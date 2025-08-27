import express from "express";
import { ThreadType, Zalo } from "zca-js";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { writeFile, readFile, readdir } from "fs";
import { unlink } from "fs/promises";
import DNSE_CLIENT from "./dnse_client.mjs";
import { BroadcastToAll, OnMessage } from "./websocket.mjs";

export async function SubscribeAllTopic() {
    const TOPIC = [
        "plaintext/quotes/krx/mdds/stockinfo/v1/roundlot/symbol/VN30F2509",
        "plaintext/quotes/krx/mdds/topprice/v1/roundlot/symbol/VN30F2509",
        "plaintext/quotes/krx/mdds/v2/ohlc/derivative/1/VN30F1M",
        "plaintext/quotes/krx/mdds/v2/ohlc/index/1/VN30"
    ]

    for (const topic of TOPIC)
        await DNSE_CLIENT.SubscribeMQTT(topic);
}

var timeout;
function ReLogin(username, password, time = 28800000) { // Re-Login every 8 hours
    if (timeout)
        clearTimeout(timeout);

    timeout = setTimeout(async () => {
        const URL = "http://localhost:7000/login";

        const response = await fetch(URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                username: username,
                password: password
            }),
        });

        if (response.ok)
            ReLogin(username, password, time);
    }, time);
}

var api = null;
const app = express();
const PORT = 7000;

// Get the current file's directory name
const __filename = fileURLToPath(import.meta.url);
const __dirname = join(dirname(__filename), "src");

// Serve static files from the current directory (where index.html and script.js are)
app.use(express.static(__dirname));
app.use(express.json());

// Define a route for the root URL to serve index.html
app.get('/', (_, res) => {
    res.sendFile(join(__dirname, "index.html"));
});

app.post("/zalo/login", async (req, res) => {
    const { imei, user_agent, cookie } = req.body;

    const zalo = new Zalo({
        selfListen: false, // mặc định false, lắng nghe sự kiện của bản thân
        checkUpdate: true, // mặc định true, kiểm tra update
        logging: true // mặc định true, bật/tắt log mặc định của thư viện
    });

    api = await zalo.login({
        cookie: JSON.parse(cookie),
        imei: imei,
        userAgent: user_agent
    })
    .then((result) => {
        res.status(200).send("Login to Zalo successfully!");
        return result;
    })
    .catch((err) => {
        console.error(err);
        res.status(500).send(err);
        return null;
    });
});

app.post("/zalo/send_message", async (req, res) => {
    if (!api)
        return res.status(500).send("Please login to Zalo first! (POST /zalo/login)");

    const { message, thread_id, thread_type, attachments } = req.body;
    const THREAD_TYPE = (thread_type == undefined || thread_type != "0") ? ThreadType.Group : ThreadType.User; // If thread_type == 0 => send to user, else send to group

    try {
        await api.sendMessage({
            msg: message,
            attachments: attachments ? [join(__dirname, attachments)] : null
        }, thread_id, THREAD_TYPE);
        return res.status(200).send("Send message successfully!");
    }
    catch (err) {
        console.error(err);
        return res.status(500).send(err);
    }
});

app.post("/img", async (req, res) => {
    try {
        const { image, name } = req.body;
        if (!image || !name)
            return res.status(400).send("Missing required parameters: image or name.");

        // Extract base64 data from data URL
        const base64Data = image.replace("data:image/png;base64,", "");

        // Create filename
        const filePath = join(__dirname, name);

        // Save file
        writeFile(filePath, base64Data, "base64", (err) => {
            if (err) throw err;
        });

        res.status(200).send("OK");
    } catch (err) {
        console.error(err);
        res.status(500).send(err.message);
    }
});

app.delete("/img", async (req, res) => {
    try {
        const { name } = req.body; // or req.query if you prefer URL parameters

        if (!name)
            return res.status(400).send("Missing required parameter: name");

        const filePath = join(__dirname, name);

        // Delete the file
        await unlink(filePath)
        .then(() => res.status(200).send("File deleted successfully"))
        .catch(() => res.status(500).send(err.message));
    } catch (err) {
        console.error(err);
        res.status(500).send(err.message);
    }
});

app.post("/json", async (req, res) => {
    try {
        const jsonData = req.body;

        if (!jsonData || Object.keys(jsonData).length === 0) {
            return res.status(400).send("No JSON data provided");
        }

        // Generate a filename with timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `data-${timestamp}.json`;
        const filePath = join(join(__dirname, "data"), filename);

        // Write JSON to file
        writeFile(filePath, JSON.stringify(jsonData, null, 2), (err) => {
            if (err) {
                console.error("Error writing file:", err);
                return res.status(500).send("Error writing JSON file");
            }
            res.status(200).send({
                message: "JSON file saved successfully",
                filename: filename,
                path: filePath
            });
        });
    } catch (error) {
        console.error("Error saving JSON file:", error);
        res.status(500).send("Error saving JSON file");
    }
});

app.get("/json", async (req, res) => {
    const dataFolder = join(__dirname, "data"); // Path to your data folder
    try {
        // Read all files in the directory
        const files = readdir(dataFolder, (err, files_) => {
            if (err) {
                console.error("Error reading the data folder:", err.message);
                return res.status(500).send(err.message);
            }

            if (files_.length === 0) {
                console.error("No files found in the data folder");
                return res.status(404).send("No files found in the data folder");
            }

            // Get the last JSON file
            const lastFile = files_[files_.length - 1];
            const filePath = join(dataFolder, lastFile);

            // Read and parse the file
            const fileContent = readFile(filePath, "utf8", (err, data) => {
                if (err) {
                    console.error("Error reading the JSON file:", err.message);
                    return res.status(500).send(err.message);
                }

                console.log(`Successfully read and parsed ${lastFile}`);
                return res.status(200).send(data);
            });
        });
    } catch (error) {
        console.error('Error reading the last JSON file:', error);
        throw error;
    }
});

app.post("/login", async (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    if (!username || !password)
        return res.status(400).send("Missing required parameters: username or password.");

    if (await DNSE_CLIENT.Login(username, password)) {
        if (await DNSE_CLIENT.ConnectMQTT()) {
            await SubscribeAllTopic();

            DNSE_CLIENT.mqtt_client.on("message", (topic, message) => {
                const msg_str = message.toString();
                const json = JSON.parse(msg_str);

                BroadcastToAll(JSON.stringify({ topic: topic, message: OnMessage(topic, json) }));
            });
            res.status(200).json({ investor_id: DNSE_CLIENT.investor_id, token: DNSE_CLIENT.token });
            ReLogin(username, password);
        }
        else
            res.status(500).send("Connect to MQTT broker failed!");
    }
    else
        res.status(500).send("Login DNSE failed!");
});

app.get("/sub-account", async (req, res) => {
    if (!DNSE_CLIENT.token)
        return res.status(400).send("Not logged in to DNSE, please call DNSEClient.Login() first!");

    if (await DNSE_CLIENT.GetSubAccounts())
        res.status(200).json({ accounts: DNSE_CLIENT.accounts });
    else
        res.status(500).send("Get sub-accounts failed!");
});

app.get("/otp", async (req, res) => {
    if (!DNSE_CLIENT.token)
        return res.status(400).send("Not logged in to DNSE, please call DNSEClient.Login() first!");

    if (await DNSE_CLIENT.GetOtp())
        res.status(200).send("Get OTP successfully!");
    else
        res.status(500).send("Get OTP failed!");
});

app.get("/trading-token", async (req, res) => {
    if (!DNSE_CLIENT.token)
        return res.status(400).send("Not logged in to DNSE, please call DNSEClient.Login() first!");

    if (await DNSE_CLIENT.GetTradingToken(req.query.otp))
        res.status(200).json({ trading_token: DNSE_CLIENT.trading_token });
    else
        res.status(500).send("Get trading token failed!");
});

// Start the server
app.listen(PORT, () => {
    console.log(`KairoTick server running at http://localhost:${PORT}`);
});