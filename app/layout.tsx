import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"StudyCompass AI | Plan your study abroad journey",description:"Research programmes, compare universities, ask your documents and organize applications."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
