import mqtt from "mqtt";

class DNSEClient {
    constructor() {
        this.investor_id = "";
        this.token = "";
        this.trading_token = "";
        this.accounts = [];

        this.mqtt_client = null;
    }

    async Login(username, password) {
        const URL = "https://api.dnse.com.vn/auth-service/login";

        const req_body = {
            username: username,
            password: password
        }

        const response = await fetch(URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(req_body)
        });

        if (response.ok) {
            const data = await response.json();
            this.token = data["token"];
            return true
        }
        return false
    }

    async GetOtp() {
        const URL = "https://api.dnse.com.vn/auth-service/api/email-otp";

        const response = await fetch(URL, {
            method: "GET",
            headers: {
                "Authorization": "Bearer " + this.token,
                "Content-Type": "application/json"
            }
        });

        return response.ok
    }

    async GetTradingToken(otp) {
        const URL = "https://api.dnse.com.vn/order-service/trading-token";

        const response = await fetch(URL, {
            method: "POST",
            headers: {
                "Authorization": "Bearer " + this.token,
                "Content-Type": "application/json",
                "otp": otp
            }
        });

        if (response.ok) {
            const data = await response.json();
            this.trading_token = data["tradingToken"];
            return true
        }
        return false
    }

    async GetAccountInfo() {
        const URL = "https://api.dnse.com.vn/user-service/api/me";

        const response = await fetch(URL, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + this.token
            }
        });

        if (response.ok) {
            const data = await response.json();
            this.investor_id = data["investorId"];
            return data;
        }
        return null;
    }

    async GetSubAccounts() {
        const URL = "https://api.dnse.com.vn/order-service/accounts";

        const response = await fetch(URL, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + this.token
            }
        });

        if (response.ok) {
            const data = await response.json();
            this.accounts = data["accounts"].map(account => account["id"]);
            return data;
        }
        return null;
    }

    async Order(symbol, order_type, price, account_id, quantity = 1, is_buy = true, loan_package_id = 1036) { // When make orders, default to 100% cash (1951, 1943, 1807, 1769 - 50% cash)
        const URL = "https://api.dnse.com.vn/order-service/v2/orders";

        const req_body = {
            symbol: symbol,
            side: is_buy ? "NB" : "NS",
            orderType: order_type,
            price: price,
            quantity: quantity,
            loanPackageId: loan_package_id,
            accountNo: account_id
        }

        const response = await fetch(URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + this.token,
                "Trading-Token": this.trading_token
            },
            body: JSON.stringify(req_body)
        });

        if (response.ok) {
            const data = await response.json();
            return data;
        }
        return null;
    }

    async ConnectMQTT() {
        try {
            if (!this.token) throw new Error("Not logged in to DNSE, please call DNSEClient.Login() first!");
            if (this.mqtt_client)
                this.mqtt_client.end(); // Disconnect the current client if possible

            if (!this.investor_id) {
                const response = await this.GetAccountInfo(); // Auto assign this.investor_id if possible
                if (!response) throw new Error("Get investorId failed!");
            }

            const randomSeq = Math.floor(Math.random() * 1000) + 1001; // Return a random integer from 1001 to 2000

            this.mqtt_client = await mqtt.connectAsync("wss://datafeed-lts-krx.dnse.com.vn:443/wss", {
                clientId: `<dnse-price-json-mqtt-ws-sub>-<${this.investor_id}>-<${randomSeq}>`,
                username: this.investor_id,
                password: this.token,
                // rejectUnauthorized: false, // disable SSL verification
                protocolVersion: 5
            })
            .then(client => {
                console.log("Connected to MQTT broker!");
                return client;
            }); // If error occur, let outside catch block handle it

            return true;
        }
        catch (err) {
            console.error("Error when attempt to connect to MQTT broker:", err);
            this.mqtt_client = null;
            return false;
        }
    }

    async SubscribeMQTT(topic) {
        try {
            if (!this.mqtt_client) throw new Error("MQTT Client haven't been connected to a broker yet!");

            this.mqtt_client.subscribe(topic, (err) => {
                if (err) throw err;
                else console.log(`Subscribed to topic ${topic}`);
            });

            return true;
        }
        catch (err) {
            console.error(`Error when attempt to subscribe to topic ${topic}: ${err}`);
            return false;
        }
    }
}

const DNSE_CLIENT = new DNSEClient();
export default DNSE_CLIENT;