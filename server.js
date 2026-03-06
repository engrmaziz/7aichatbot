const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
// Limit increased to 50mb to support base64 image strings
app.use(express.json({ limit: '50mb' }));

app.post('/api/nvidia', async (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ error: "Missing Authorization header" });
    }

    try {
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

        // Force instant streaming headers to prevent Express from buffering the response
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        });

        // Manually read and push chunks to the frontend instantly
        const reader = response.body.getReader();
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            res.write(value); // Push the raw chunk directly to the browser
        }
        res.end();

    } catch (error) {
        console.error("Proxy Error:", error);
        // Only send a 500 error if headers haven't already been sent down the stream
        if (!res.headersSent) {
            res.status(500).json({ error: "Failed to connect to NVIDIA API via local proxy." });
        } else {
            res.end();
        }
    }
});

app.listen(PORT, () => {
    console.log(`🚀 NVIDIA Proxy Server running at http://localhost:${PORT}`);
});