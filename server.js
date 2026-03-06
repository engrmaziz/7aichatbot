const express = require('express');
const cors = require('cors');
const { Readable } = require('stream');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
// We increase the JSON limit to 50mb because Base64 images can be large!
app.use(express.json({ limit: '50mb' }));

app.post('/api/nvidia', async (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ error: "Missing Authorization header" });
    }

    try {
        // Forward the exact request from your frontend to NVIDIA
        const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authHeader,
                'Accept': 'text/event-stream'
            },
            body: JSON.stringify(req.body)
        });

        if (!response.ok) {
            const errorData = await response.text();
            return res.status(response.status).send(errorData);
        }

        // Setup headers to tell the browser "Hey, a stream is coming!"
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        // Pipe the NVIDIA Web Stream directly into the Express Response
        // This is the magic that keeps your real-time typing effect working seamlessly
        Readable.fromWeb(response.body).pipe(res);

    } catch (error) {
        console.error("Proxy Error:", error);
        res.status(500).json({ error: "Failed to connect to NVIDIA API via local proxy." });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 NVIDIA Proxy Server running at http://localhost:${PORT}`);
});