const axios = require('axios');

async function testGateway() {
    console.log("🚀 Testing API Gateway LMS Sync Endpoint...");
    try {
        const payload = {
            // Valid allowed fields
            internId: 'intern_9912_aziz',
            moduleId: 'deposits-onboarding-01',
            progressPercentage: 100,
            finalScore: 850,
            completionStatus: 'PASSED',
            
            // Sensitive fields that SHOULD be stripped out by the DLP filter
            customerName: 'Aziz Abdullayev',
            customerBalance: 15500000,
            cardNumber: '8600123456789012'
        };
        
        console.log("\nSending Payload to Gateway:", payload);

        const response = await axios.post('http://localhost:3000/api/v1/lms/sync-progress', payload);

        console.log("\n✅ Test Successful!");
        console.log("Gateway Response:", response.data);
    } catch (error) {
        console.error("\n❌ Test Failed!");
        if (error.response) {
            console.error("Status:", error.response.status);
            console.error("Data:", error.response.data);
        } else {
            console.error(error.message);
        }
    }
}

testGateway();
