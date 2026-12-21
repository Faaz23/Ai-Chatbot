import io
import os
import tempfile
import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
from backend import app as study

def pdf(text):
    writer=PdfWriter()
    page=writer.add_blank_page(width=400,height=400)
    fonts=DictionaryObject({NameObject("/F1"):DictionaryObject({NameObject("/Type"):NameObject("/Font"),NameObject("/Subtype"):NameObject("/Type1"),NameObject("/BaseFont"):NameObject("/Helvetica")})})
    page[NameObject("/Resources")]=DictionaryObject({NameObject("/Font"):fonts})
    stream=DecodedStreamObject()
    stream.set_data(("BT /F1 14 Tf 50 300 Td ("+text+") Tj ET").encode())
    page[NameObject("/Contents")]=writer._add_object(stream)
    b=io.BytesIO()
    writer.write(b)
    return b.getvalue()

class StudyTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.env=patch.dict(os.environ,{"STUDYCOMPASS_DB":self.temp.name+"/test.sqlite"})
        self.env.start()
        self.client=TestClient(study.app)
        self.other=TestClient(study.app)
        self.client.get("/api/history")
        self.other.get("/api/history")
    def tearDown(self):
        self.client.close()
        self.other.close()
        self.env.stop()
        self.temp.cleanup()
    def test_catalog(self):
        r=self.client.get("/api/universities")
        self.assertEqual(len(r.json()["universities"]),3)
        self.assertTrue(all(u["url"].startswith("https://") for u in r.json()["universities"]))
    def test_source_only_history(self):
        r=self.client.post("/api/chat",json={"question":"Rostock information systems","use_ai":False})
        self.assertEqual(r.status_code,200)
        a=r.json()
        self.assertEqual(a["mode"],"sources_only")
        self.assertIn("Rostock",a["sources"][0]["title"])
        self.assertEqual(len(self.client.get("/api/history").json()["messages"]),2)
        self.assertEqual(self.other.get("/api/history").json()["messages"],[])
        self.client.delete("/api/history")
        self.assertEqual(self.client.get("/api/history").json()["messages"],[])
    def test_greetings_without_model(self):
        with patch.object(study,"ollama",side_effect=httpx.ConnectError("offline")):
            for question,language,expected in [("Hello!","en","Hello!"),("Hallo","de","Hallo!"),("Thanks","en","You're welcome!")]:
                r=self.client.post("/api/chat",json={"question":question,"use_ai":True,"language":language})
                self.assertEqual(r.status_code,200)
                a=r.json()
                self.assertEqual(a["mode"],"workspace_help")
                self.assertTrue(a["text"].startswith(expected))
                self.assertEqual(a["sources"],[])
        self.assertEqual(len(self.client.get("/api/history").json()["messages"]),6)
    def test_model_connection_status(self):
        with patch.object(study,"ollama",side_effect=httpx.ConnectError("offline")):
            self.assertFalse(self.client.get("/api/health").json()["ollama_reachable"])
        with patch.object(study,"ollama",return_value={"models":[]}):
            health=self.client.get("/api/health").json()
            self.assertTrue(health["ollama_reachable"])
            self.assertFalse(health["model_ready"])
        with patch.object(study,"ollama",return_value={"models":[{"name":"llama3.2:latest"},{"name":"nomic-embed-text:latest"}]}):
            health=self.client.get("/api/health").json()
            self.assertTrue(health["model_ready"])
            self.assertTrue(health["embedding_ready"])
    def test_conversation_without_sources(self):
        with patch.object(study,"retrieve",return_value=([],"keyword")), patch.object(study,"ollama",return_value={"message":{"content":"Hey! How can I help?"}}) as model:
            r=self.client.post("/api/chat",json={"question":"yooo","use_ai":True})
            self.assertEqual(r.json()["mode"],"ollama")
            self.assertEqual(r.json()["sources"],[])
            self.assertEqual(model.call_args.args[0],"/api/chat")

    def test_no_evidence(self):
        a=self.client.post("/api/chat",json={"question":"zyxqwk","use_ai":False}).json()
        self.assertEqual(a["sources"],[])
        self.assertIn("couldn't find",a["text"])
    def test_pdf_retrieval_and_delete(self):
        r=self.client.post("/api/documents",files={"file":("course.pdf",pdf("Astronomy laboratory begins in April."),"application/pdf")})
        self.assertEqual(r.status_code,201,r.text)
        ident=r.json()["id"]
        a=self.client.post("/api/chat",json={"question":"Astronomy laboratory","use_ai":False}).json()
        self.assertEqual(a["sources"][0]["page"],1)
        self.assertEqual(a["sources"][0]["title"],"course.pdf")
        self.assertEqual(self.other.get("/api/documents").json()["documents"],[])
        self.assertEqual(self.other.delete("/api/documents/"+ident).status_code,404)
        self.assertEqual(self.client.delete("/api/documents/"+ident).status_code,200)
        self.assertEqual(self.client.get("/api/history").json()["messages"],[])
    def test_invalid_upload(self):
        self.assertEqual(self.client.post("/api/documents",files={"file":("a.pdf",b"not a pdf","application/pdf")}).status_code,400)
    def test_application_crud_isolation(self):
        data={"programme":"Computer Science","university":"Rostock","deadline":"2027-05-01","status":"Preparing","notes":"Check requirements"}
        r=self.client.post("/api/applications",json=data)
        self.assertEqual(r.status_code,201,r.text)
        ident=r.json()["id"]
        self.assertEqual(self.other.get("/api/applications").json()["applications"],[])
        self.assertEqual(self.other.put("/api/applications/"+ident,json=data).status_code,404)
        self.assertEqual(self.other.delete("/api/applications/"+ident).status_code,404)
        self.assertEqual(self.client.put("/api/applications/"+ident,json={**data,"status":"Submitted"}).json()["status"],"Submitted")
        self.assertEqual(self.client.delete("/api/applications/"+ident).status_code,200)
    def test_origin_and_host(self):
        self.assertEqual(self.client.post("/api/chat",headers={"Origin":"https://bad.example"},json={"question":"hello"}).status_code,403)
        self.assertEqual(self.client.get("/api/history",headers={"Host":"bad.example"}).status_code,400)
    def test_ollama_mock(self):
        def fake(path,payload=None,timeout=30):
            if path=="/api/embed":
                return {"embeddings":[[1.,0.]]+[[1.,0.] if "Rostock" in t else [0.,1.] for t in payload["input"][1:]]}
            self.assertIn("Rostock",payload["messages"][-1]["content"])
            return {"message":{"content":"Rostock offers a relevant programme [1]."}}
        with patch.object(study,"ollama",side_effect=fake):
            r=self.client.post("/api/chat",json={"question":"Rostock","use_ai":True}).json()
        self.assertEqual(r["mode"],"ollama")
        self.assertEqual(r["retrieval"],"semantic")
        self.assertIn("Rostock",r["sources"][0]["title"])
    def test_fallback_unavailable(self):
        with patch.object(study,"ollama",side_effect=httpx.ConnectError("offline")):
            r=self.client.post("/api/chat",json={"question":"Rostock","use_ai":True}).json()
        self.assertEqual(r["mode"],"sources_only")
        self.assertEqual(r["retrieval"],"keyword")
    def test_constraints(self):
        self.assertEqual(self.client.post("/api/chat",json={"question":"x"}).status_code,422)
        self.assertEqual(self.client.post("/api/applications",json={"programme":"X","university":"Y","status":"Unknown"}).status_code,422)

if __name__=="__main__":unittest.main()
