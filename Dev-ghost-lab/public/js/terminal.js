const terminal = document.getElementById("terminal-output");

const commands = {

  help: `
Available commands:

help                 Show help menu
docker ps            List running containers
docker images        Show local Docker images
docker stats         Show container resource usage
docker build         Build Ghost Lab container

jenkins status       Show Jenkins pipeline status
jenkins build        Trigger Jenkins build

kubectl get pods     Show Kubernetes pods
kubectl logs         Show sandbox logs

git status           Show git repository status

logs                 Show recent threat logs
threat scan          Run malware behaviour scan

whoami               Show current user
pwd                  Show current directory
date                 Show current system time

clear                Clear terminal
`,

  "docker ps": `
CONTAINER ID   IMAGE          STATUS          PORTS
a1b2c3d4       nginx          Up 5 minutes    0.0.0.0:8080->80/tcp
b7c8d9e0       ghost-lab      Up 2 minutes    0.0.0.0:3000->3000/tcp
`,

  "docker images": `
REPOSITORY   TAG       IMAGE ID       SIZE
nginx        latest    605c77e624dd   142MB
ghost-lab    v1.0      7f8d9a1bc234   310MB
ubuntu       latest    4e5021d210f6   77MB
`,

  "docker stats": `
CONTAINER     CPU %    MEM USAGE     NET I/O
ghost-lab     12%      120MB         1.2MB
sandbox-01    28%      210MB         4.8MB
elk-stack     18%      512MB         9.3MB
`,

  "docker build": `
[+] Building 4.2s (12/12) FINISHED
 => Loading build context
 => Building Ghost Lab container
 => Configuring sandbox isolation
 => Applying security policies

BUILD SUCCESSFUL
Image: ghost-lab:v1.0
`,

  "jenkins status": `
Jenkins Service: RUNNING
Last Build: SUCCESS
Pipeline Status: DEPLOYED
Active Pipelines: 4
`,

  "jenkins build": `
Pipeline Triggered...

Stage [Checkout]    SUCCESS
Stage [Build]       SUCCESS
Stage [Test]        SUCCESS
Stage [Deploy]      SUCCESS

Pipeline #47 COMPLETED
`,

  "kubectl get pods": `
NAME              STATUS      RESTARTS
sandbox-01        Running     0
elk-stack         Running     0
monitor-agent     Running     0
deception-svc     Running     0
`,

  "kubectl logs": `
[INFO] Sandbox initialized
[INFO] Sample injected successfully
[WARN] Suspicious DNS request detected
[ALERT] Privilege escalation attempt
[INFO] Logs sent to Elasticsearch
`,

  "git status": `
On branch main

Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
`,

  logs: `
[INFO] Sandbox container started
[INFO] Jenkins pipeline triggered
[WARN] Suspicious outbound traffic detected
[ALERT] Possible privilege escalation attempt
[INFO] Threat logs forwarded successfully
`,

  "threat scan": `
Scanning sandbox environment...

[INFO] Analysing processes
[INFO] Monitoring network traffic
[WARN] Unknown DNS beacon detected
[ALERT] Malware behaviour signature matched

Threat Score: HIGH
`,

  whoami: `
ghost-admin
`,

  pwd: `
/opt/ghost-lab/sandbox
`,

  date: `
${new Date().toString()}
`,

  clear: "CLEAR"
};


// Command history
const history = [];
let historyIndex = -1;


// Color formatting
function colorize(text) {
  return text
    .replace(/\[ALERT\]/g, '<span style="color:#f38ba8">[ALERT]</span>')
    .replace(/\[WARN\]/g, '<span style="color:#f9e2af">[WARN]</span>')
    .replace(/\[INFO\]/g, '<span style="color:#a6e3a1">[INFO]</span>')
    .replace(/\b(RUNNING|SUCCESS|DEPLOYED|Running|HIGH|Up \d+ \w+)\b/g,
      '<span style="color:#89dceb">$1</span>');
}


// Prevent HTML injection
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


function printOutput(html) {
  const out = document.createElement("div");
  out.className = "terminal-line";
  out.innerHTML = html;
  terminal.appendChild(out);
}


function createInputLine() {

  const line = document.createElement("div");
  line.className = "terminal-line";

  line.innerHTML = `
    <span class="prompt">ghost@lab:~$&nbsp;</span>
    <input 
      type="text" 
      class="terminal-input" 
      autocomplete="off" 
      spellcheck="false"
      autofocus
    />
  `;

  terminal.appendChild(line);

  const input = line.querySelector("input");

  input.focus();


  input.addEventListener("keydown", function (e) {

    // Arrow Up History
    if (e.key === "ArrowUp") {

      e.preventDefault();

      if (historyIndex < history.length - 1) {
        historyIndex++;
        input.value = history[historyIndex];
      }

      return;
    }


    // Arrow Down History
    if (e.key === "ArrowDown") {

      e.preventDefault();

      if (historyIndex > 0) {
        historyIndex--;
        input.value = history[historyIndex];
      } else {
        historyIndex = -1;
        input.value = "";
      }

      return;
    }


    // Ctrl + L clear terminal
    if (e.ctrlKey && e.key.toLowerCase() === "l") {

      e.preventDefault();

      terminal.innerHTML = "";
      createInputLine();

      return;
    }


    // TAB autocomplete
    if (e.key === "Tab") {

      e.preventDefault();

      const partial = input.value.trim();

      const match = Object.keys(commands).find(cmd =>
        cmd.startsWith(partial)
      );

      if (match) {
        input.value = match;
      }

      return;
    }


    // ENTER command execution
    if (e.key !== "Enter") return;

    const cmd = input.value.trim();

    input.disabled = true;


    // Save command history
    if (cmd) {
      history.unshift(cmd);
      historyIndex = -1;
    }


    const result = commands[cmd];


    // Unknown command
    if (result === undefined) {

      if (cmd !== "") {

        printOutput(`
          <span style="color:#f38ba8">
            bash: ${escapeHtml(cmd)}: command not found
          </span>
        `);

      }

    }

    // Clear command
    else if (result === "CLEAR") {

      terminal.innerHTML = "";

    }

    // Normal output
    else {

      printOutput(`
        <pre>${colorize(result)}</pre>
      `);

    }


    createInputLine();

    terminal.scrollTop = terminal.scrollHeight;

  });

}


createInputLine();