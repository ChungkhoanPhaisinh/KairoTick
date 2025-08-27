import { SetWarningLine, Login_DNSE_and_connect_MQTT, Login_Zalo, SaveDataJSON, LoadDataJSON, UpdateVN30Chart } from "./ViewModel.js";
import { DNSE_CLIENT } from "./Model.js";

const SELECT = document.getElementById("ACCOUNT_IDs");
async function GetAccountIDsAndUpdateUI() {
    const url = "http://localhost:7000/sub-account";
    const response = await fetch(url);

    if (response.ok) {
        const SELECT = document.getElementById("ACCOUNT_IDs");
        const json = await response.json();

        for (const account_id of json["accounts"]) {
            const option = document.createElement("option");
            option.value = account_id;
            option.text = account_id;

            SELECT.appendChild(option);
        }
    }
}

const SET_WARNING_LINE_BTTN = document.getElementById("SET_WARNING_LINE_BTTN");
SET_WARNING_LINE_BTTN.onclick = (event) => {
    event.preventDefault(); // Stop the page from reloading

    SetWarningLine(document.getElementById("warning-line").value);
}

const DNSE_LOGIN_BTTN = document.getElementById("DNSE_LOGIN_BTTN");
export async function UpdateDNSELoginBttn(investor_id, token, success = true) {
    localStorage.removeItem("investor_id");
    localStorage.removeItem("token");
    DNSE_LOGIN_BTTN.classList.remove("login_success");
    DNSE_LOGIN_BTTN.value = "Login";

    if (success) {
        localStorage.setItem("investor_id", investor_id);
        localStorage.setItem("token", token);
        DNSE_LOGIN_BTTN.classList.add("login_success");
        DNSE_LOGIN_BTTN.value = "Logged in!";
    }
}
DNSE_LOGIN_BTTN.onclick = async (event) => {
    event.preventDefault(); // Stop the page from reloading

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const success = await Login_DNSE_and_connect_MQTT(username, password);
    if (success) {
        GetAccountIDsAndUpdateUI();
        UpdateDNSELoginBttn(DNSE_CLIENT.investor_id, DNSE_CLIENT.token, success);
    }
    else {
        alert("Login failed!");
        // IF LOGIN FAILED, ADD CODE HERE
    }
}

const ZALO_LOGIN_BTTN = document.getElementById("ZALO_LOGIN_BTTN");
function UpdateZaloLoginBttn(imei, cookie, user_agent, success = true) {
    localStorage.removeItem("imei");
    localStorage.removeItem("cookie");
    localStorage.removeItem("user_agent");
    ZALO_LOGIN_BTTN.classList.remove("login_success");
    ZALO_LOGIN_BTTN.value = "Login";

    if (success) {
        localStorage.setItem("imei", imei);
        localStorage.setItem("cookie", cookie);
        localStorage.setItem("user_agent", user_agent);
        ZALO_LOGIN_BTTN.classList.add("login_success");
        ZALO_LOGIN_BTTN.value = "Logged in!";
    }
}
ZALO_LOGIN_BTTN.onclick = (event) => {
    event.preventDefault(); // Stop the page from reloading

    const zalo_data = document.getElementById("zalo_data");
    const file = zalo_data.files[0];

    if (!file) {
        alert("Please select a JSON file first");
        return;
    }

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const { imei, cookie, user_agent } = JSON.parse(e.target.result);

            if (!imei || !cookie || !user_agent)
                throw new Error("Missing required parameters: imei, cookie, or user_agent.");

            const success = await Login_Zalo(imei, cookie, user_agent);
            UpdateZaloLoginBttn(imei, cookie, user_agent, success)
        } catch (error) {
            console.error("Error parsing JSON:", error);
            alert("Invalid JSON file. Please check the file format.");
        }
    };

    reader.readAsText(file);
}

const SEND_OTP_BTTN = document.getElementById("SEND_OTP_BTTN");
SEND_OTP_BTTN.onclick = async (event) => {
    const URL = "http://localhost:7000/otp";

    if (await fetch(URL))
        alert("Send OTP successfully!");
    else
        alert("Send OTP failed!");
}

const CONFIRM_OTP_BTTN = document.getElementById("CONFIRM_OTP_BTTN");
function UpdateConfirmOTPBttn(trading_token, success = true) {
    localStorage.removeItem("trading_token");
    CONFIRM_OTP_BTTN.classList.remove("login_success");
    CONFIRM_OTP_BTTN.value = "Confirm OTP";

    if (success) {
        localStorage.setItem("trading_token", trading_token);
        CONFIRM_OTP_BTTN.classList.add("login_success");
        CONFIRM_OTP_BTTN.value = "OTP Confirmed!";
    }
}
CONFIRM_OTP_BTTN.onclick = async (event) => {
    event.preventDefault(); // Stop the page from reloading

    const otp = document.getElementById("email-otp").value;

    const now = Date.now();
    const response = await fetch("http://localhost:7000/trading-token?otp=" + otp);

    if (response.ok) {
        const json = await response.json();
        DNSE_CLIENT.trading_token = json["trading_token"];

        alert("OTP authentication successful.");
        localStorage.setItem("trading_token_received_time", now);
    }
    else
        alert("OTP authentication failed!");

    UpdateConfirmOTPBttn(DNSE_CLIENT.trading_token, success);
}

// const BUY_BTTN = document.getElementById("BUY_BTTN");
// BUY_BTTN.onclick = async (event) => {
//     if (!SELECT.value) {
//         alert("Please select an account first!");
//         return;
//     }

//     const response = await DNSE_CLIENT.Order("ACB", "LO", 21000, SELECT.value);

//     if (response)
//         alert("BUY success!");
//     else
//         alert("BUY failed!");
// }

// const SELL_BTTN = document.getElementById("SELL_BTTN");
// SELL_BTTN.onclick = async (event) => {
//     if (!SELECT.value) {
//         alert("Please select an account first!");
//         return;
//     }

//     const response = await DNSE_CLIENT.Order("ACB", "LO", 24000, SELECT.value, is_buy = false);

//     if (response)
//         alert("SELL success!");
//     else
//         alert("SELL failed!");
// }

const SAVE_DATA_BTTN = document.getElementById("SAVE_DATA");
SAVE_DATA_BTTN.onclick = async (event) => {
    await SaveDataJSON();
}

const SYMBOL_SELECT = document.getElementById("SYMBOL");
SYMBOL_SELECT.addEventListener("change", function() {
    // This function will be executed whenever the selection changes
    UpdateVN30Chart(this.value);
});

// index.html function
document.addEventListener("DOMContentLoaded", async function() {
    // Tab switching
    const tabButtons = document.querySelectorAll(".tab-bttn");
    const tabContents = document.querySelectorAll(".tab-content-container");

    tabButtons.forEach(button => {
        button.onclick = () => {
            // Remove active class from all
            tabButtons.forEach(btn => btn.classList.remove("active"));
            tabContents.forEach(content => content.classList.remove("active"));

            // Add active to corresponding tab
            const tabId = button.getAttribute("for");
            document.getElementById(tabId).classList.add("active");
            button.classList.add("active"); // To decorate button, don't affect core functionality
        }
    });

    const investor_id = localStorage.getItem("investor_id");
    const token = localStorage.getItem("token");

    if (investor_id && token) {
        DNSE_CLIENT.investor_id = investor_id;
        DNSE_CLIENT.token = token;

        const dnse_username = localStorage.getItem("dnse_username");
        const dnse_password = localStorage.getItem("dnse_password");

        const success = await Login_DNSE_and_connect_MQTT(dnse_username, dnse_password);
        if (success) {
            await GetAccountIDsAndUpdateUI();
            SetWarningLine(parseInt(localStorage.getItem("warning_line")) || -1);
        }
        else {
            alert("Login failed!");
            localStorage.removeItem("dnse_username");
            localStorage.removeItem("dnse_password");
        }

        await UpdateDNSELoginBttn(DNSE_CLIENT.investor_id, DNSE_CLIENT.token, success);
        await UpdateVN30Chart("VN30F1M", true);
        await LoadDataJSON();
    }

    // Check if trading-token is still usable (not 8 hours have passed since get it)
    const trading_token = localStorage.getItem("trading_token");
    const trading_token_received_time = localStorage.getItem("trading_token_received_time");
    const time_passed = Date.now() - trading_token_received_time;
    if (trading_token) {
        if (time_passed < 28_800_000) {
            DNSE_CLIENT.trading_token = trading_token;
            UpdateConfirmOTPBttn(trading_token, true);

            setTimeout(() => {
                UpdateConfirmOTPBttn("", false);
            }, 28_800_000 - time_passed);
        }
        else {
            console.log("TIMEOUT TRADING_TOKEN");
            localStorage.removeItem("trading_token_received_time");
            UpdateConfirmOTPBttn("", false);
        }
    }

    const imei = localStorage.getItem("imei");
    const cookie = localStorage.getItem("cookie");
    const user_agent = localStorage.getItem("user_agent");

    if (imei && cookie && user_agent) {
        const success = await Login_Zalo(imei, cookie, user_agent);
        UpdateZaloLoginBttn(imei, cookie, user_agent, success);
    }
});