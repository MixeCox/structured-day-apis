require('dotenv').config();
const express = require('express');
const app = express();
const PORT = 4000;

app.use(express.json());

const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const dailyFeedbackStore = [];

async function getGeminiResponse(userData) {
    const { 
        longTermGoals = [], 
        shortTermGoals = [], 
        wakeUpTimes = {}, 
        pastActivities = [], 
        deadlines = [] 
    } = userData;

    const today = new Date();
    const dayOfWeek = today.getDay(); 
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const selectedWakeUpTime = isWeekend ? (wakeUpTimes.weekend || "08:00") : (wakeUpTimes.weekday || "07:00");

    const prompt = `
        You are a world-class project manager and personal productivity expert. Your goal is to create a highly actionable, structured daily plan that fights against chaos and unpredictability.
        
        The user has provided the following information:
        - **Long-term goals:** ${longTermGoals.join(', ')}
        - **Short-term goals (each requiring one actionable step today):** ${shortTermGoals.join(', ')}
        - **Preferred wake-up time for today:** ${selectedWakeUpTime}
        - **Deadlines:** ${deadlines.join(', ')}
        
        Consider the user's past activities from yesterday for re-time-blocking and learning:
        - **Yesterday's Activities:** ${pastActivities.join(', ')}
        
        Based on all this information, create a detailed daily plan. The plan must adhere to the following strict format:
        1.  **Start the plan precisely at the preferred wake-up time** and continue hour by hour until a reasonable bedtime (around 10 PM - midnight, adjusting for wake-up time).
        2.  For each hour or significant block, provide a clear time range and a **bullet-point list** of highly actionable tasks.
        3.  Ensure that for each of the provided "short-term goals," there is **at least one single, reasonable, and highly actionable step** scheduled for today. This step should be concrete and completable.
        4.  **Prioritize tasks that contribute to deadlines.**
        5.  Include essential breaks (meals, short rests).
        6.  The entire response must be a readable, well-formatted string, with each time block on a new line.
        
        **Example Format:**
        ${selectedWakeUpTime} - ${parseInt(selectedWakeUpTime.split(':')[0]) + 1}:00 AM/PM:
        * Task 1
        * Task 2
        
        [Next Hour] - [Next Hour]:
        * Task A
        * Task B
        
        ---
        
        Finally, provide a brief, "Steve Jobs" style motivational quote or principle at the very end, to inspire extreme focus and execution.
    `;

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Error generating content from Gemini:", error);
        throw new Error("Failed to generate plan from AI. Please try again later.");
    }
}

app.get('/', (req, res) => {
    res.json({ message: 'Welcome to the Structured Day API!' });
});

app.post('/daylookslike', async (req, res) => {
    try {
        const userData = req.body;

        if (!userData || !userData.longTermGoals || !userData.shortTermGoals || !userData.wakeUpTimes || 
            !userData.wakeUpTimes.weekday || !userData.wakeUpTimes.weekend || !userData.deadlines || !userData.pastActivities) {
            return res.status(400).json({ error: 'Missing required fields in the request body. Please provide longTermGoals, shortTermGoals, wakeUpTimes (weekday & weekend), deadlines, and pastActivities.' });
        }

        const geminiResponse = await getGeminiResponse(userData);
        res.json({ plan: geminiResponse });
    } catch (error) {
        console.error('Error in /daylookslike endpoint:', error.message);
        res.status(500).json({ error: error.message || 'Failed to generate a response for your day plan.' });
    }
});

app.post('/feedback', (req, res) => {
    const feedback = req.body;

    if (!feedback || !feedback.date || !feedback.actualActivities || !feedback.notes) {
        return res.status(400).json({ error: 'Missing required feedback fields: date, actualActivities, and notes.' });
    }

    feedback.id = Date.now();
    dailyFeedbackStore.push(feedback);

    res.status(200).json({ message: 'Feedback received successfully!', feedbackId: feedback.id });
});

app.listen(PORT, () => console.log(`Server running on PORT ${PORT}`));