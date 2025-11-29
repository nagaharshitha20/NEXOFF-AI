from knowledge_base import KnowledgeBase

def test_knowledge_base():
    kb = KnowledgeBase()
    
    # Test queries covering different topics
    test_queries = [
        "What are the symptoms of a heart attack?",
        "What is artificial intelligence and its applications?",
        "How does 3D printing work?",
        "What are the common causes of allergies?",
        "Explain the basics of blockchain technology",
        "What is machine learning and how does it work?",
        "What are the symptoms of COVID-19?",
        "How is anaphylaxis treated?",
        "What are the advantages of cloud computing?",
        "Explain the importance of cybersecurity"
    ]
    
    print("\nTesting knowledge base queries:")
    print("=" * 50)
    
    for query in test_queries:
        print(f"\nQuery: {query}")
        answer = kb.get_answer(query)
        print("\nAnswer:")
        print("-" * 30)
        print(answer)
        print("=" * 50)

if __name__ == "__main__":
    test_knowledge_base() 