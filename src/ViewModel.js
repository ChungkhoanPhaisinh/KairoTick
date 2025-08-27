import { LoginDNSEAndConnectMQTT, LoginZalo, SendZaloMessage, SaveJSONData, LoadJSONData, LoadOHLCVData } from "./Model.js";
import { createChart, LineSeries, CandlestickSeries } from "./modules/lightweight-charts.mjs";
import { socket } from "./Model.js";

async function SaveIMG(html_canvas_el, file_name) {
    const base64 = html_canvas_el.toDataURL("image/png");
    const URL = "http://localhost:7000/img";

    const response = await fetch(URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            image: base64,
            name: file_name
        }),
    });

    return response.ok
}
async function DeleteIMG(file_name) {
    const URL = "http://localhost:7000/img";
    const response = await fetch(URL, {
        method: "DELETE",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            name: file_name
        }),
    });

    return response.ok
}
async function SendZaloWarning(message, file_name, thread_type = "1") {
    try {
        const attachments = await SaveIMG(DUMUABAN_CHART.takeScreenshot(), file_name);
        if (!attachments)
            throw new Error("Tải ảnh thất bại")

        const thread_id = document.getElementById("zalo_thread_id").value;
        await SendZaloMessage(message, file_name, thread_id, thread_type);
        await DeleteIMG(file_name);

        return true;
    }
    catch (error) {
        console.error(error);
        return false;
    }
}

var have_warned_bid = false;
var have_recently_send_bid_warning = false;
var have_warned_offer = false;
var have_recently_send_offer_warning = false;
function CheckWarning(bid_value, offer_value) {
    const warning_value = parseInt(localStorage.getItem("warning_line"));
    if (warning_value) {
        if (bid_value < warning_value) {
            if (!have_warned_bid) {
                have_warned_bid = true;

                if (!have_recently_send_bid_warning) {
                    SendZaloWarning("Dư mua đã xuống dưới ngưỡng cảnh báo", "warning_buy.png");
                    have_recently_send_bid_warning = true;
                    setTimeout(() => { have_recently_send_bid_warning = false }, 60000);
                }
            }
        }
        else if (bid_value > warning_value)
            have_warned_bid = false;

        // OFFER logic
        if (offer_value < warning_value) {
            if (!have_warned_offer) {
                have_warned_offer = true;

                if (!have_recently_send_offer_warning) {
                    SendZaloWarning("Dư bán đã xuống dưới ngưỡng cảnh báo", "warning_sell.png");
                    have_recently_send_offer_warning = true;
                    setTimeout(() => { have_recently_send_offer_warning = false }, 60000);
                }
            }
        }
        else if (offer_value > warning_value)
            have_warned_offer = false;
    }
}

const chartOptions = {
    layout: {
        textColor: "black",
        background: { type: "solid", color: "white" }
    },
    autoSize: true,
    timeScale: {
        timeVisible: true, // Show time labels
        borderVisible: true,
        // Optional: Custom tick mark formatter for HH:MM:SS format
        tickMarkFormatter: (time, tickMarkType, locale) => {
            const date = new Date(time); // Assuming timestamp is in milliseconds
            return date.toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false // Ensures 24-hour format
            });
        }
    },
    localization: {
        locale: "vi-VN",
        // ADD OR MODIFY THIS SECTION FOR THE HOVER TIME TAG
        timeFormatter: (time) => {
            const date = new Date(time); // Assuming timestamp is in milliseconds
            return date.toLocaleTimeString("vi-VN", {
                day: "2-digit",
                month: "2-digit"
            });
        },
    },
};

const VN30_CHART = createChart(document.getElementById("TradingViewVN30"), chartOptions);
const VN30_Series = VN30_CHART.addSeries(LineSeries, { color: "#ff9900" });
const VN30_derivative_Series = VN30_CHART.addSeries(CandlestickSeries, { upColor: '#26a69a', downColor: '#ef5350', borderVisible: false, wickUpColor: '#26a69a', wickDownColor: '#ef5350' });
VN30_CHART.timeScale().fitContent();

const DUMUABAN_CHART = createChart(document.getElementById("TradingViewDuMuaBan"), chartOptions);
const bidLineSeries = DUMUABAN_CHART.addSeries(LineSeries, { color: "#00ff00" });
const offerLineSeries = DUMUABAN_CHART.addSeries(LineSeries, { color: "#ff0000" });
DUMUABAN_CHART.timeScale().fitContent();

const NN_CHART = createChart(document.getElementById("TradingViewNN"), chartOptions);
const foreignBuySeries = NN_CHART.addSeries(LineSeries, { color: "#00ff00" });
const foreignSellSeries = NN_CHART.addSeries(LineSeries, { color: "#ff0000" });
NN_CHART.timeScale().fitContent();

// Create chart
var buy_price_list = [];
var buy_qtty_list = [];
var sell_price_list = [];
var sell_qtty_list = [];
const ctx = document.getElementById("BUY_DEPTH_CHART").getContext("2d");
// Need to import "https://cdn.jsdelivr.net/npm/chart.js" in index.html
const buy_chart = new Chart(ctx, {
    type: "bar", // For Chart.js 3.x+, use this with indexAxis config
    data: {
        labels: buy_price_list,
        datasets: [{
            label: "Lệnh mua",
            data: buy_qtty_list,
            backgroundColor: 'rgba(54, 162, 235, 0.7)',
            borderColor: 'rgba(54, 162, 235, 1)',
            borderWidth: 1
        }]
    },
    options: {
        indexAxis: 'y', // This makes the bars horizontal (Chart.js 3.x+)
        responsive: true,
        maintainAspectRatio: false,  // This is the critical setting
        scales: {
            x: {
                beginAtZero: true,
                title: {
                    display: true,
                    text: "Số HĐ đặt"
                },
                suggestedMax: 100
            },
            y: {
                title: {
                    display: true,
                    text: "Giá"
                },
            }
        }
    }
});

const sell_ctx = document.getElementById("SELL_DEPTH_CHART").getContext("2d");
// Need to import "https://cdn.jsdelivr.net/npm/chart.js" in index.html
const sell_chart = new Chart(sell_ctx, {
    type: "bar", // For Chart.js 3.x+, use this with indexAxis config
    data: {
        labels: sell_price_list,
        datasets: [{
            label: "Lệnh bán",
            data: sell_qtty_list,
            backgroundColor: 'rgba(235, 54, 54, 0.7)',
            borderColor: 'rgba(235, 54, 90, 1)',
            borderWidth: 1
        }]
    },
    options: {
        indexAxis: 'y', // This makes the bars horizontal (Chart.js 3.x+)
        responsive: true,
        maintainAspectRatio: false,  // This is the critical setting
        scales: {
            x: {
                beginAtZero: true,
                title: {
                    display: true,
                    text: "Số HĐ đặt"
                },
                suggestedMax: 100
            },
            y: {
                title: {
                    display: true,
                    text: "Giá"
                },
            }
        }
    }
});

var current_warning_line = null;
export function SetWarningLine(value = 5000) {
    if (current_warning_line) {
        bidLineSeries.removePriceLine(current_warning_line);
        current_warning_line = null;
    }

    if (value > 0) {
        const warning_line = {
            price: value,
            color: "#ff6600",
            lineWidth: 2,
            lineStyle: 2, // LineStyle.Dashed
            axisLabelVisible: true,
            title: "warning",
        };
        current_warning_line = bidLineSeries.createPriceLine(warning_line);
        localStorage.setItem("warning_line", value);
    }
}

function OnMessage(topic, message) { // message should be a JSON object
    switch (topic) {
        case "plaintext/quotes/krx/mdds/topprice/v1/roundlot/symbol/VN30F2509":
            bidLineSeries.update({ time: message.time, value: message.totalBidQtty });
            offerLineSeries.update({ time: message.time, value: message.totalOfferQtty });

            const BID = message.bid;
            const OFFER = message.offer;

            buy_price_list = BID.map(data => data.price);
            buy_qtty_list = BID.map(data => data.qtty);
            sell_price_list = OFFER.map(data => data.price);
            sell_qtty_list = OFFER.map(data => data.qtty);

            buy_chart.data.labels = buy_price_list;
            buy_chart.data.datasets[0].data = buy_qtty_list;
            buy_chart.update();

            sell_chart.data.labels = sell_price_list;
            sell_chart.data.datasets[0].data = sell_qtty_list;
            sell_chart.update();

            CheckWarning(parseInt(message.totalBidQtty), parseInt(message.totalOfferQtty));
            break;

        case "plaintext/quotes/krx/mdds/stockinfo/v1/roundlot/symbol/VN30F2509":
            foreignBuySeries.update({time: message.time, value: message.buyForeignQuantity});
            foreignSellSeries.update({time: message.time, value: message.sellForeignQuantity});
            break;

        case "plaintext/quotes/krx/mdds/v2/ohlc/derivative/1/VN30F1M":
            VN30_derivative_Series.update({time: message.time, open: message.open, high: message.high, low: message.low, close: message.close});
            break;

        case "plaintext/quotes/krx/mdds/v2/ohlc/index/1/VN30":
            VN30_Series.update({time: message.time, value: message.close});
            break;

        default:
            break;
    }
}

export async function Login_DNSE_and_connect_MQTT(username, password) {
    return await LoginDNSEAndConnectMQTT(username, password);
}

export async function Login_Zalo(imei, cookie, user_agent) {
    return await LoginZalo(imei, cookie, user_agent);
}

export async function SaveDataJSON() {
    const data = {
        "DU_MUA": bidLineSeries.data(),
        "DU_BAN": offerLineSeries.data(),
        "VN30": VN30_Series.data(),
        "VN30F1M": VN30_derivative_Series.data(),
        "FOREIGN_BUY": foreignBuySeries.data(),
        "FOREIGN_SELL": foreignSellSeries.data()
    }

    await SaveJSONData(data);
}

export async function LoadDataJSON() {
    const data = await LoadJSONData();

    if (data) {
        bidLineSeries.setData(data["DU_MUA"]);
        offerLineSeries.setData(data["DU_BAN"]);

        foreignBuySeries.setData(data["FOREIGN_BUY"]);
        foreignSellSeries.setData(data["FOREIGN_SELL"]);
    }
};

export async function UpdateVN30Chart(symbol = "VN30F1M", update_VN30 = false) {
    // Create Date objects for the specified times
    const fromDate = new Date(2025, 6, 18, 8, 59, 59); // Month is 0-indexed (0=Jan, 6=Jul) (yy-MM-dd hh-mm-ss)
    const toDate = new Date(2025, 7, 21, 14, 45, 1);

    const VN30_Derivative_Data = await LoadOHLCVData(fromDate.getTime() / 1000, toDate.getTime() / 1000, "derivative", symbol);
    if (VN30_Derivative_Data) {
        const final_data = [];

        for (let i = 0; i < VN30_Derivative_Data['t'].length; ++i) {
            const data = {
                open: VN30_Derivative_Data['o'][i],
                high: VN30_Derivative_Data['h'][i],
                low: VN30_Derivative_Data['l'][i],
                close: VN30_Derivative_Data['c'][i],
                time: VN30_Derivative_Data['t'][i] * 1000
            }

            final_data.push(data);
        }

        VN30_derivative_Series.setData(final_data);
    }

    if (!update_VN30) return;

    const VN30_Data = await LoadOHLCVData(fromDate.getTime() / 1000, toDate.getTime() / 1000, "index", "VN30");
    if (VN30_Data) {
        const final_data = [];

        for (let i = 0; i < VN30_Data['t'].length; ++i) {
            const data = {
                value: VN30_Data['c'][i],
                time: VN30_Data['t'][i] * 1000
            }

            final_data.push(data);
        }

        VN30_Series.setData(final_data);
    }
}

// Adding a window resize event handler to resize the chart when the window size changes.
// Note: for more advanced examples (when the chart doesn"t fill the entire window) you may need to use ResizeObserver -> https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver
// window.addEventListener("resize", () => {
//     CHART.resize(window.innerWidth, window.innerHeight);
// });


// Event handlers
socket.onopen = (event) => {
    console.log('Connected to server!');
};

socket.onmessage = async (event) => {
    const data = JSON.parse(event.data);

    if ("topic" in data) {
        const { topic, message } = data;
        OnMessage(topic, message);
    }
    else {
        bidLineSeries.setData(data["DU_MUA"]);
        offerLineSeries.setData(data["DU_BAN"]);

        foreignBuySeries.setData(data["FOREIGN_BUY"]);
        foreignSellSeries.setData(data["FOREIGN_SELL"]);
    }
}