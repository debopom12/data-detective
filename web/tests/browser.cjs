// Run after npm run build with Playwright and Chromium available.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const net = require("node:net");

async function main() {
  const socket = net.createServer().listen(0,"127.0.0.1");
  await once(socket,"listening");
  const port = socket.address().port;
  socket.close();
  const base = "http://127.0.0.1:"+port;
  const server = spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{
    stdio:"inherit",env:{...process.env, CLERK_SECRET_KEY:"",NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:""}
  });
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
    const page = await browser.newPage({viewport:{width:1360,height:900}});
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    for(let i=0;i<50;i++){
      try { if ((await fetch(base)).ok) break; } catch {}
      await new Promise(resolve=>setTimeout(resolve,300));
    }
    for(const method of ["GET","POST","DELETE"]){
      assert.equal((await fetch(base+"/api/summaries",{method})).status,401);
    }
    await page.goto(base);
    const click = name=>page.getByRole("button",{name,exact:true}).click();
    await page.getByText("Open dashboard",{exact:false}).click();
    const frame = page.frameLocator("iframe");
    await frame.locator("#results").waitFor();
    assert.equal(await frame.locator("html").getAttribute("data-theme"),"dark");
    await frame.locator("#file").setInputFiles({name:"private.csv",mimeType:"text/csv",buffer:Buffer.from("x,y\n1,\n1,\n3,4\n")});
    await frame.getByText("Analysis complete · private.csv").waitFor();
    await click("Save summary");
    assert.deepEqual(await page.locator("dd").allTextContents(),["3","2","2","1","0"]);
    assert.ok(!(await page.locator("dialog").innerText()).includes("private"));
    await click("Save for this session");
    await click("Close");
    await page.setViewportSize({width:375,height:812});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await click("History");
    await click("Delete");
    await click("Confirm deletion");
    await page.getByText("No summaries yet.").waitFor();
    await click("Close");
    await page.goto(base+"/analyzer.html");
    await page.locator("#results").waitFor();
    assert.deepEqual(errors,[]);
    console.log("PASS guest API protection, dashboard, upload, summary, history, deletion, mobile width and standalone");
  } finally {
    if(browser) await browser.close();
    server.kill();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
