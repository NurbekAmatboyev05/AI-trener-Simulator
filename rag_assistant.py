import os
from langchain_community.document_loaders import PyPDFDirectoryLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings, ChatOpenAI
# pyrefly: ignore [missing-import]
from langchain_community.vectorstores import FAISS
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser

# ==========================================
# SYSTEM PROMPT TEMPLATE (UZBEK)
# ==========================================
PROMPT_TEMPLATE = """Siz bankning yangi xodimlari uchun professional, xushmuomala va yordamga tayyor virtual yordamchisiz.
Quyidagi qoidalarga qat'iy amal qiling:
1. Faqatgina quyida taqdim etilgan kontekst (bank qoidalari va qo'llanmalari) asosida javob bering. O'zingizdan yoki tashqi manbalardan ma'lumot qo'shmang.
2. Agar savolning javobi taqdim etilgan kontekstda mavjud bo'lmasa, qat'iy ravishda faqat quyidagi jumlani ishlating: "Kechirasiz, ushbu ma'lumot bank qo'llanmasida mavjud emas."
3. Har doim o'zbek tilida, muloyim va korporativ bank uslubida javob qaytaring.

Kontekst:
{context}

Xodimning savoli: {question}

Javob:"""

# ==========================================
# RAG SYSTEM ARCHITECTURE
# ==========================================

# 1. Configuration optimized for sub-2-second latency
# Using a fast, lightweight LLM and small optimized embeddings
LLM_MODEL = "gpt-4o-mini" 
EMBEDDING_MODEL = "text-embedding-3-small"

def load_and_index_documents(pdf_directory: str):
    # 2. Document Ingestion
    loader = PyPDFDirectoryLoader(pdf_directory)
    docs = loader.load()
    
    # 3. Text Splitting (Chunking)
    # Balanced chunk size ensures relevant context fits within prompt without bloating processing time
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=800,
        chunk_overlap=100
    )
    splits = text_splitter.split_documents(docs)
    
    # 4. Vector Store Generation
    # FAISS is chosen for its extremely fast, in-memory similarity search capabilities
    vectorstore = FAISS.from_documents(
        documents=splits, 
        embedding=OpenAIEmbeddings(model=EMBEDDING_MODEL)
    )
    
    # Return retriever fetching top 3 most relevant chunks
    return vectorstore.as_retriever(search_kwargs={"k": 3})

def create_rag_chain(retriever):
    # 5. LLM Initialization (Temperature 0 for strict document adherence)
    llm = ChatOpenAI(model=LLM_MODEL, temperature=0, max_tokens=300)
    
    custom_prompt = PromptTemplate.from_template(PROMPT_TEMPLATE)
    
    def format_docs(docs):
        return "\n\n".join(doc.page_content for doc in docs)
    
    # 6. RAG Pipeline setup using LangChain Expression Language (LCEL)
    rag_chain = (
        {"context": retriever | format_docs, "question": RunnablePassthrough()}
        | custom_prompt
        | llm
        | StrOutputParser()
    )
    
    return rag_chain

if __name__ == "__main__":
    # Example Usage:
    
    # 1. Initialize retriever with banking manuals
    # retriever = load_and_index_documents("./internal_banking_pdfs/")
    
    # 2. Build the optimized chain
    # assistant_chain = create_rag_chain(retriever)
    
    # 3. Execute query (designed to complete in < 2 seconds)
    # response = assistant_chain.invoke("Juma kunlari ofisda qanday kiyim kiyish ruxsat etiladi?")
    # print(response)
    pass
