# Ghost Lab 👻

**A Zero-Trust Deception Environment for Revealing Hidden Malware Behaviour**

## Quick Start

```bash
git clone https://github.com/yourusername/ghost-lab.git
cd ghost-lab
cp .env.example .env    # edit with your email credentials
npm install
npm start               # runs on http://localhost:3000
```

## Docker

```bash
docker-compose up --build
```

## Environment Variables

| Variable      | Description                        |
|---------------|------------------------------------|
| PORT          | Server port (default 3000)         |
| EMAIL_USER    | Gmail address for contact form     |
| EMAIL_PASS    | Gmail App Password (not password)  |

## Deployment

For production, build the Docker image and deploy to any VPS:

```bash
docker build -t ghost-lab .
docker run -d -p 80:3000 --env-file .env ghost-lab
```

## Tech Stack
- Node.js + Express (backend)
- Vanilla HTML/CSS/JS (frontend)
- Docker + Jenkins (CI/CD demo)
- ELK Stack, Wireshark, Python (project tools)