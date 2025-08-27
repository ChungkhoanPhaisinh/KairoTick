export const DNSE_CLIENT = {
    investor_id: "",
    token: "",
    trading_token: "",
    accounts: []
}

export async function LoginDNSEAndConnectMQTT(username = "", password = "") {
    const URL = "http://localhost:7000/login";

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
        DNSE_CLIENT.investor_id = data["investor_id"];
        DNSE_CLIENT.token = data["token"];
        localStorage.setItem("dnse_username", username);
        localStorage.setItem("dnse_password", password);
        return true;
    }

    return false;
}

export async function LoginZalo(imei, cookie, user_agent) {
    const URL = "http://localhost:7000/zalo/login";

    const req_body = {
        imei: imei,
        cookie: cookie,
        user_agent: user_agent
    }

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(req_body)
    });

    return response.ok
}

export async function SendZaloMessage(message, attachments = null, thread_id, thread_type) {
    const URL = "http://localhost:7000/zalo/send_message";

    const req_body = {
        message: message,
        thread_id: thread_id,
        thread_type: thread_type,
        attachments: attachments
    }

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(req_body)
    });

    return response.ok
}

export async function SaveJSONData(json) {
    const URL = "http://localhost:7000/json";

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(json)
    });

    return response.ok;
}

export async function LoadJSONData() {
    const URL = "http://localhost:7000/json";

    const response = await fetch(URL);
    if (response.ok)
        return await response.json();
    else
        return null;
}

export async function LoadOHLCVData(from_time, to_time, type = "derivative", symbol = "VN30F1M") {
    const URL = `https://api.dnse.com.vn/chart-api/v2/ohlcs/${type}?from=${from_time}&to=${to_time}&symbol=${symbol}&resolution=1`

    const response = await fetch(URL);

    if (response.ok)
        return JSON.parse(await response.text());
    else
        return null;
}

// Create a WebSocket connection to your server
export const socket = new WebSocket('ws://localhost:7001');

socket.onerror = (error) => {
    console.error('WebSocket error:', error);
};

socket.onclose = () => {
    console.log('Disconnected from server');
};