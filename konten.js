import http from "node:http";
import fs from "node:fs/promises";

const server = http.Server();

const HOST = "localhost";
const PORT = 4000;
const proxySecret = process.env.PROXY_SECRET;

server.on("request", async (request, response) => {
    const method = request.method;
    const url = new URL(`http://${request.headers.host}${request.url}`);
    const path = url.pathname;

    if (request.headers["proxy-secret"] !== proxySecret) {
        response.writeHead(403);
        response.end("403 forbidden");
        return;
    }
    if (path === "/" && method === "GET") {
        try {
            const page = await fs.readFile("./pages/home.html", "utf-8");
            response.writeHead(200, {
                "Content-Type": "text/html",
            });
            response.end(page);
        } catch (error) {
            console.log(error);
        }
    }
    else if (path === "/about" && method === "GET") {

        //tempat hadle res
        try {
            const page = await fs.readFile("./pages/about.html", "utf-8");
            response.writeHead(200, {
                "Content-Type": "text/html",
            });
            response.end(page);
        } catch (error) {
            console.log(error);
        }
    }
    else if (path === "/contact" && method === "GET") {

        //tempat handle res
        try {
            const page = await fs.readFile("./pages/contact.html", "utf-8");
            response.writeHead(200, { "Content-Type": "text/html" });
            response.end(page);
        } catch (error) {
            console.log(error);
        }
    }
    else if (path === "/gambar.jpeg" && method === "GET") {
        try {
            const image = await fs.readFile("./img/gambar.jpeg");
            response.writeHead(200, { "Content-Type": "image/jpeg" });
            response.end(image);
        } catch (error) {
            console.log(error);
        }
    }
    else if (path === "/gambar2.jpeg" && method === "GET") {
        try {
            const image = await fs.readFile("./img/gambar2.jpeg");
            response.writeHead(200, { "Content-Type": "image/jpeg" });
            response.end(image);
        } catch (error) {
            console.log(error);
        }
    }
    else if (path === "/gambar3.jpeg" && method === "GET") {
        try {
            const image = await fs.readFile("./img/gambar3.jpeg");
            response.writeHead(200, { "Content-Type": "image/jpeg" });
            response.end(image);
        } catch (error) {
            console.log(error);
        }
    }
    else {
        response.writeHead(404, { "Content-Type": "text/plain" });
        response.end("404 Page Not Found");
    }

});

server.listen(PORT, HOST, () => {
    console.log(`Server berjalan di http://${HOST}:${PORT}`);
});