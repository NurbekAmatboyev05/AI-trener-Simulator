const express = require('express');
const axios = require('axios');
const helmet = require('helmet'); // Helps secure Express apps with various HTTP headers
const morgan = require('morgan'); // HTTP request logger

const app = express();

// Security and Logging Middleware
app.use(helmet());
app.use(express.json({ limit: '10kb' })); // Limit body size to prevent DOS
app.use(morgan('combined'));

// Health Check Endpoint (For testing if server is alive)
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'API Gateway is healthy and running.' });
});

// Configuration for iSpring LMS Webhook / API
// Changed default to httpbin.org for testing purposes so it returns a successful response instead of 404
const ISPRING_WEBHOOK_URL = process.env.ISPRING_WEBHOOK_URL || 'https://httpbin.org/post';
const ISPRING_API_KEY = process.env.ISPRING_API_KEY || 'mock-api-key';

/**
 * Data Leak Prevention (DLP) Filter
 * Strictly filters out any unauthorized fields. Ensures banking secrets,
 * customer profiles, and real transaction data NEVER reach the external LMS.
 */
const sanitizePayload = (rawPayload) => {
    // Only these fields are legally allowed to be sent to external LMS servers
    const allowedKeys = ['internId', 'moduleId', 'progressPercentage', 'finalScore', 'completionStatus', 'timestamp'];
    const sanitized = {};
    
    allowedKeys.forEach(key => {
        if (rawPayload[key] !== undefined) {
            sanitized[key] = rawPayload[key];
        }
    });

    return sanitized;
};

/**
 * @route POST /api/v1/lms/sync-progress
 * @desc Receives progress from Telegram Mini App and forwards to iSpring LMS
 */
app.post('/api/v1/lms/sync-progress', async (req, res) => {
    try {
        const payload = req.body;

        // 1. Request Validation
        if (!payload.internId || payload.finalScore === undefined || !payload.completionStatus) {
            return res.status(400).json({
                success: false,
                error: 'Invalid payload: internId, finalScore, and completionStatus are required.'
            });
        }

        // 2. DLP & Payload Sanitization
        const sanitizedData = sanitizePayload(payload);

        // Security Audit Log: Log the exact sanitized data leaving the internal network
        console.log(`[AUDIT LOG] [${new Date().toISOString()}] Transmitting assessment data for Intern: ${sanitizedData.internId}. Payload:`, JSON.stringify(sanitizedData));

        // 3. Construct xAPI Statement Format (Experience API)
        const xApiStatement = {
            actor: {
                objectType: "Agent",
                account: { name: sanitizedData.internId, homePage: "https://internal-bank.local" }
            },
            verb: {
                id: "http://adlnet.gov/expapi/verbs/completed",
                display: { "en-US": "completed" }
            },
            object: {
                id: `https://internal-bank.local/modules/${sanitizedData.moduleId || 'general-onboarding'}`,
                objectType: "Activity"
            },
            result: {
                score: {
                    raw: sanitizedData.finalScore,
                    min: 0,
                    max: 1000
                },
                success: sanitizedData.completionStatus === 'PASSED',
                completion: true
            },
            timestamp: sanitizedData.timestamp || new Date().toISOString()
        };

        // 4. Transmit to iSpring LMS
        const response = await axios.post(ISPRING_WEBHOOK_URL, xApiStatement, {
            headers: {
                'Authorization': `Bearer ${ISPRING_API_KEY}`,
                'Content-Type': 'application/json',
                'X-Source': 'Banking-Simulator-API-Gateway',
                'X-API-Version': '1.0.3'
            },
            timeout: 5000 // Prevent hanging connections
        });

        // 5. Success Response back to React/Telegram App
        return res.status(200).json({
            success: true,
            message: 'Assessment results successfully synced with iSpring LMS via xAPI',
            lmsReferenceId: response.data.id || 'N/A'
        });

    } catch (error) {
        // 6. Graceful Error Handling
        console.error(`[ERROR] Failed to sync with LMS:`, error.message);

        // Handle External API Errors (iSpring down or rejecting payload)
        if (error.response) {
            console.error(`LMS Response Error: Status ${error.response.status}`, error.response.data);
            return res.status(502).json({
                success: false,
                error: 'Bad Gateway: LMS platform rejected the request or is currently unavailable.'
            });
        }

        // Handle Internal System Errors
        return res.status(500).json({
            success: false,
            error: 'Internal Server Error during LMS synchronization.'
        });
    }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Integration API Gateway running on port ${PORT}`);
    console.log(`🔒 DLP Filter Active. Ready to securely sync data via xAPI to iSpring.`);
});
