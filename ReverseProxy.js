import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path, { extname } from "node:path"
import { randomUUID } from "node:crypto";

const proxySecret = process.env.PROXY_SECRET;
const privateKeyPath = path.resolve(import.meta.dirname, "server.key");
const certificatePath = path.resolve(import.meta.dirname, "server.crt");
const privateKey = fs.readFileSync(privateKeyPath);
const certificate = fs.readFileSync(certificatePath);
const proxy = https.Server({
    key: privateKey,
    cert: certificate,
})

const ADMIN_CREDENTIALS = {
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD
};

const maxIn60Second = 20;
const SESSION_DURATION_MS = 30 * 60 * 1000; // Session lasts 30 minutes before admin needs to log in again
const SERVER_PORT = 4000
const PROXY_PORT = 8080

proxy.on("request", async (req, res) => {
    const method = req.method;
    const path = req.url;
    const requestPath = path.split("?")[0];
    const ip = req.socket.remoteAddress;

    if (method === "GET" && path === "/") {
        const content = fs.createReadStream("./pages/proxy.html");
        res.writeHead(200);
        content.pipe(res);

    } else if (method === "GET" && path === "/login") {
        const content = fs.createReadStream("./pages/login.html");
        res.writeHead(200, { "Content-Type": "text/html" });
        content.pipe(res);

    } else if (method === "POST" && path === "/login") {
        try {
            const { username, password } = await parseLoginData(req);

            // Check whether the submitted credentials match the admin credentials
            if (username !== ADMIN_CREDENTIALS.username ||
                password !== ADMIN_CREDENTIALS.password) {

                res.writeHead(401, { "Content-Type": "text/plain" });
                res.end("Invalid username or password");
                return;
            }

            // Generate a unique ID for the new session
            const sessionId = crypto.randomUUID();

            // Save the session on the server
            sessionMap.set(sessionId, {
                username: username,
                expiresAt: Date.now() + SESSION_DURATION_MS
            });

            // Send the session ID to the browser through a cookie
            res.writeHead(302, {
                "Set-Cookie": `sessionId=${sessionId}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=1800`,
                "Location": "/admin"
            });
            res.end();

        } catch (error) {
            res.writeHead(400, { "Content-Type": "text/plain" });
            res.end("Invalid login request");
        }

    } else if (method === "GET" && path === "/admin") {
        const session = getValidSession(req);

        // Redirect visitors who do not have a valid session
        if (!session) {
            res.writeHead(302, { "Location": "/" });
            res.end();
            return;
        }

        const content = fs.createReadStream("./pages/admin.html");
        res.writeHead(200, { "Content-Type": "text/html" });
        content.pipe(res);

    } else if (method === "GET" && path === "/api/stats") {

        // Redirect direct browser visits to the admin page
        const accept = req.headers.accept || "";

        if (accept.includes("text/html")) {
            res.writeHead(302, { "Location": "/admin" });
            res.end();
            return;
        }

        // Only authenticated administrators can access page statistics
        const session = getValidSession(req);

        if (!session) {
            res.writeHead(401, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Unauthorized" }));
            return;
        }

        // Converts stored page statistics into a format to load later in admin page
        const pages = Array.from(pageAccessMap.entries())
            .map(([page, count]) => ({ page, count }));

        // Calculate the total number of recorded accesses
        const totalAccesses = pages.reduce((sum, item) => sum + item.count, 0);

        // Send the statistics to the admin dashboard
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            totalAccesses,
            pages
        }));

    } else if (method === "POST" && path === "/logout") {

        const sessionId = getSessionId(req);

        if (sessionId) {
            sessionMap.delete(sessionId);
        }

        // Remove the session cookie from the browser
        res.writeHead(302, {
            "Set-Cookie": "sessionId=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0",
            "Location": "/"
        });
        res.end();
    
    } else if (requestPath === "/content" || requestPath.startsWith("/content/")) {   //INI YANG REDIRECT KE SERVER KONTEN
        try {
            if (extname(path) == "") {  //extname bakal cek apakah ada . di string path dan return ekstensi
                await restrictUsage(ip);

                // Get the requested content page without the /content prefix
                const trackedPage = requestPath.slice("/content".length) || "/";

                if (method === "GET") {
                    recordPageAccess(trackedPage);
                }
            }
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
            server.setHeader("proxy-secret", proxySecret);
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

const sessionMap = new Map();

const pageAccessMap = new Map();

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

function parseLoginData(req) {
    return new Promise((resolve, reject) => {
        let body = "";

        req.on("data", (chunk) => {
            body += chunk.toString();
        });

        req.on("end", () => {
            const formData = new URLSearchParams(body);

            resolve({
                username: formData.get("username"),
                password: formData.get("password")
            });
        });

        req.on("error", reject);
    });
}

function getSessionId(req) {
    const cookies = req.headers.cookie || "";

    const sessionCookie = cookies
        .split(";")
        .find(cookie => cookie.trim().startsWith("sessionId="));

    if (!sessionCookie) {
        return null;
    }

    return sessionCookie.trim().slice("sessionId=".length);
}

function getValidSession(req) {

    const sessionId = getSessionId(req);

    if (!sessionId) {
        return null;
    }

    const session = sessionMap.get(sessionId);

    if (!session || Date.now() >= session.expiresAt) {
        sessionMap.delete(sessionId);
        return null;
    }

    return session;
}

function recordPageAccess(pagePath) {

    // Ignore static files such as CSS, JavaScript and images
    if (/\.(css|js|png|jpe?g|gif|svg|ico|webp|woff2?|ttf)$/i.test(pagePath)) {
        return;
    }

    // Remove trailing slash so /about/ and /about count as the same page
    const normalizedPath = pagePath.length > 1 && pagePath.endsWith("/")
        ? pagePath.slice(0, -1)
        : pagePath;

    // Increase the access count, starting from 1 if this is a new page
    pageAccessMap.set(
        normalizedPath,
        (pageAccessMap.get(normalizedPath) || 0) + 1
    );
}

