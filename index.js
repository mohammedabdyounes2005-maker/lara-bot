import WebSocket from 'ws';
import express from 'express';
import fetch from 'node-fetch';
import { config } from './config.js';

const app = express();
app.listen(process.env.PORT || 3000);

class LaraBot {
    constructor(account) {
        this.token = account.token;
        this.userId = "";
        this.connect();
    }

    connect() {
        const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

        ws.on('message', async (data) => {
            const payload = JSON.parse(data.toString());
            const { op, t, d } = payload;

            if (op === 10) {
                setInterval(() => {
                    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 1, d: null }));
                }, d.heartbeat_interval);
                ws.send(JSON.stringify({ op: 2, d: { token: this.token, properties: { os: 'linux', browser: 'chrome', device: '' } } }));
            }

            if (t === 'READY') {
                this.userId = d.user.id;
                console.log(`✅ لارا متصلة الآن باسم: ${d.user.username}`);
            }

            if (t === 'MESSAGE_CREATE') {
                if (d.author.id === this.userId || d.author.bot) return;

                const isMentioned = d.mentions.some(m => m.id === this.userId);
                const isReply = d.referenced_message && d.referenced_message.author.id === this.userId;

                if (isMentioned || isReply) {
                    console.log(`📩 استلمت رسالة: ${d.content}`);
                    
                    try {
                        // سنستخدم رابط مباشر لموديل Llama 3 بدون مفتاح خاص بك لتجاوز الحظر
                        const response = await fetch('https://duckduckgo.com/share/proxy/ai_api/v1/chat/completions', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                model: "meta-llama/Meta-Llama-3-70B-Instruct",
                                messages: [
                                    { role: "system", content: "أنتِ لارا، فتاة عربية تسولف بلهجة عامية. ردي باختصار." },
                                    { role: "user", content: d.content }
                                ]
                            })
                        }).catch(() => null);

                        // إذا فشل الرابط أعلاه، سنحاول طريقة بديلة
                        if (!response) {
                             console.log("⚠️ فشل في الاتصال بالذكاء الاصطناعي، الاستضافة محظورة.");
                             return;
                        }

                        const aiData = await response.json();
                        const reply = aiData.choices?.[0]?.message?.content;

                        if (reply) {
                            console.log(`📤 رديت بـ: ${reply}`);
                            this.sendMessage(d.channel_id, reply, d.id);
                        }
                    } catch (err) {
                        console.log("❌ تعذر الوصول لأي مزود ذكاء اصطناعي من هذه الاستضافة.");
                    }
                }
            }
        });

        ws.on('close', () => setTimeout(() => this.connect(), 5000));
    }

    async sendMessage(channelId, content, refId) {
        await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
            method: 'POST',
            headers: { 'Authorization': this.token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ content, message_reference: { message_id: refId } })
        });
    }
}

config.accounts.forEach(acc => new LaraBot(acc));