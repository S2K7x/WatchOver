# WatchOver

> I spent years as a SOC Tier 2 analyst triaging phishing emails manually — opening AnyRun, checking VirusTotal, validating SPF/DKIM/DMARC, hunting the sender domain on WHOIS. Every. Single. Time.
>
> WatchOver automates that entire workflow.

Upload a suspicious email. Get a verdict in seconds.

---

## What it does

WatchOver parses an email (`.eml`, `.msg`, or plain text) and runs it through two analysis layers:

**Layer 1 — Static detection rules**
Each module fires independently and contributes a weighted score:

| Module | What it checks |
|---|---|
| Header parser | Sender, routing path, spoofing indicators |
| Auth checker | SPF · DKIM · DMARC alignment |
| Content scanner | Urgency language, typos, tone anomalies |
| URL analysis | VirusTotal + URLScan reputation |
| File analysis | Attachment hash → VirusTotal |
| OSINT module | Domain age (WHOIS) · IP reputation (AbuseIPDB) |

**Layer 2 — AI verdict engine**
All signals are passed to an LLM that correlates them, produces a risk verdict, explains its reasoning in plain language, and generates actionable recommendations.

Final output: `LOW` / `MEDIUM` / `HIGH` / `CRITICAL`

---

## Why two layers?

Static rules are fast, deterministic, and auditable. AI is contextual — it understands that a domain created 2 days ago + failed SPF + urgent wire transfer language isn't three separate signals, it's one coordinated attack pattern.

This is how enterprise tools like Sublime Security and Abnormal Security are built. WatchOver brings that logic to an open-source, self-hostable tool.

---

## Modularity

WatchOver is designed to work with whatever you have. No API key = module disabled, analysis continues.

**Supported API providers:**

| Category | Options |
|---|---|
| Threat intel | VirusTotal · URLScan.io · AbuseIPDB |
| AI provider | Claude · OpenAI · Gemini · OpenRouter · Ollama (local) |
| Domain intel | WHOIS (no key required) · DNS (no key required) |

Keys are stored locally in your browser. Nothing is sent to any server except the APIs you configure.

---

## Privacy-first deployment

**Cloud demo** → hosted on Vercel, use it directly  
**Local (recommended for sensitive emails)** → run it yourself in one command:

```bash
git clone https://github.com/S2K7x/WatchOver
cd WatchOver
cp .env.example .env.local   # add your API keys
docker-compose up
```

Open `http://localhost:3000` — that's it.

With Ollama as your AI provider, zero data leaves your machine.

---

## Stack

- **Frontend + Backend** — Next.js (API routes)
- **Deployment** — Vercel / Docker
- **No database** — stateless by design

---

## Real-time analysis UI

Modules execute live — you watch each check run, pass, or flag in real time. The interface shows you exactly what triggered the verdict, not just the score.

---

## Export

Every analysis produces:
- **PDF report** — for tickets, managers, or incident documentation
- **JSON report** — for SIEM ingestion or further automation

---

## Roadmap

- [ ] `.eml` and `.msg` parser
- [ ] Header + auth analysis modules
- [ ] URL and file analysis via VirusTotal + URLScan
- [ ] OSINT module (WHOIS + AbuseIPDB)
- [ ] Weighted scoring engine
- [ ] AI verdict layer (multi-provider)
- [ ] Real-time module execution UI
- [ ] PDF + JSON export
- [ ] Docker support
- [ ] Settings page (API key management)

---

## Contributing

Open source, PRs welcome. If you're a SOC analyst and something in the detection logic is wrong — open an issue, I want to hear it.

---

## Author

**Shai Krief** — SOC Tier 2 analyst, security researcher  
[GitHub](https://github.com/S2K7x) · [LinkedIn](https://linkedin.com/in/shai-krief-964087333) · [Portfolio](https://hub.krf-studio.com)