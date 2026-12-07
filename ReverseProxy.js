import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path"

const privateKeyPath = path.resolve(import.meta.dirname, "server.key");
const certificatePath = path.resolve(import.meta.dirname, "server.crt");
const privateKey = fs.readFileSync(privateKeyPath);
const certificate = fs.readFileSync(certificatePath);
const proxy = https.Server({
    key: privateKey,
    cert: certificate,
})

const maxIn60Second = 20;
const SERVER_PORT = 4000
const PROXY_PORT = 8080

//Tinggal belum page admin

proxy.on("request", async (req, res) => {
    const method = req.method;
    const path = req.url;
    const ip = req.socket.remoteAddress;
    if (method === "GET" && path === "/") {
        const content = fs.createReadStream("./pages/proxy.html");
        res.writeHead(200);
        content.pipe(res);
    } else if (path.startsWith("/content")) {   //INI YANG REDIRECT KE SERVER KONTEN
        try {
            await restrictUsage(ip);

            const server_path = path.slice("/content".length) || "/";
            let { hostname, port } = new URL("http://" + req.headers.host);
            port = SERVER_PORT;
            const server = http.request({
                host: hostname,
                port: port,
                method: method,
                path: server_path,
                headers: req.headers,
            })
            req.pipe(server)
            server.on("response", (serverResponse) => {
                res.writeHead(serverResponse.statusCode, serverResponse.headers);
                serverResponse.pipe(res);
            })

        } catch (error) {
            console.log(error.message);
            const content = fs.createReadStream("./pages/usageRestricted.html");
            res.writeHead(429);
            content.pipe(res);
        }
    } else {
        res.writeHead(404)
        res.end("404 page not found");
    }
})

proxy.listen(PROXY_PORT, () => {
    console.log(`Proxy listening on https://localhost:${PROXY_PORT}`)
})

const usageMap = new Map();

//setiap 60 detik reset mapnya
setInterval(() => {
    usageMap.clear();
    console.log("60 seconds mark")
}, 60000)

async function restrictUsage(ip) {
    const usage = usageMap.get(ip);
    if (usage === undefined) {
        usageMap.set(ip, 1);
    } else if (usage < maxIn60Second) {
        usageMap.set(ip, usage + 1);
    } else {
        throw new Error("User's usage has exceeded limit in 60 seconds")
    }
    return;
}