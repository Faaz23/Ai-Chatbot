import {defineConfig,devices} from "@playwright/test";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {randomUUID} from "node:crypto";
export default defineConfig({testDir:"e2e",workers:1,timeout:30000,use:{baseURL:"http://127.0.0.1:8123",launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{}},webServer:{command:"python -m uvicorn backend.app:app --host 127.0.0.1 --port 8123",url:"http://127.0.0.1:8123/api/universities",timeout:30000,reuseExistingServer:false,env:{STUDYCOMPASS_DB:join(tmpdir(),"sc-"+randomUUID()+".sqlite"),OLLAMA_URL:"http://127.0.0.1:9"}},projects:[{name:"desktop",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}]});
