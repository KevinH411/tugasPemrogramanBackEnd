import http from "node:http";
import fs from "node:fs";

const maxIn60Second = 20;
const proxy = new http.Server();

//NOTE: redirect ke server belum selesai

proxy.on("request", async (req, res) => {
    const method = req.method;
    const path = req.url;
    const ip = req.socket.remoteAddress;
    try {
        await restrictUsage(ip);

        let hostname = new URL("http://" + req.headers.host);
        let port = null;
        const server = http.request({
            host: hostname,
            port: port,
            method: method,
            path: path,
            headers: req.headers,
        })
        req.pipe(server)
        server.on("response", (serverResponse) => {
            res.writeHead(serverResponse.statusCode, serverResponse.headers);
            serverResponse.pipe(res);
        })
        
    } catch (error) {
        console.log(error.message);
        const content = fs.createReadStream("usageRestricted.html");
        res.writeHead(429);
        content.pipe(res);
    }
})

const usageMap = new Map();

//setiap 60 detik reset mapnya
setInterval(() => {
    usageMap.clear();
}, 60000)

async function restrictUsage(ip) {
    const usage = usageMap.get(ip);
    if (usage === undefined) {
        usageMap.set(ip, 1);
    } else if (usage < maxIn60Second) {
        usageMap.set(ip, usage + 1);
    } else {
        throw new Error("Usage exceeded in 60 seconds")
    }
    return;
}