import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import readline from "node:readline";

async function promptPassword() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question("Enter your Ascent password: ", (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  const argPassword = process.argv[2];
  const password = (argPassword ?? (await promptPassword())).trim();
  if (!password || password.length < 6) {
    console.error("Password must be at least 6 characters.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  const secret = crypto.randomBytes(32).toString("hex");

  console.log("\nAdd these environment variables to Railway (and your local .env.local):\n");
  console.log(`APP_PASSWORD_HASH=${hash}`);
  console.log(`SESSION_SECRET=${secret}\n`);
  console.log("Never commit these values to git.");
}

main();
