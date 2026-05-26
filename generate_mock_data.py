import random
import json
from datetime import datetime, timedelta
from faker import Faker

fake = Faker()

UZBEK_FIRST_NAMES = [
    "Aziz", "Bekzod", "Dilshod", "Eldor", "Farhod", "G'ayrat", "Hasan", "Islom", "Jahongir", "Komil",
    "Malika", "Nigora", "Oydin", "Zuhra", "Shahnoza", "Umid", "Vohid", "Yodgor", "Zafar", "Gulnoza",
    "Temur", "Rustam", "Alisher", "Sardor", "Dildora", "Sevara", "Madina", "Iroda", "Jasur", "Bobur"
]

UZBEK_LAST_NAMES = [
    "Abdullayev", "Karimov", "Rahimov", "Usmonov", "Ibragimov", "Yusupov", "Nurmatov", "Ergashev",
    "Toshpulatov", "Rustamov", "Alimov", "Qodirov", "Safarov", "Jalilov", "Murodov", "Ahmedov",
    "Mahmudov", "Umarov", "Ismoilov", "Hasanov", "Nazarov", "Olimov", "Qosimov", "Xolmatov"
]

def generate_uzbek_name():
    return random.choice(UZBEK_FIRST_NAMES), random.choice(UZBEK_LAST_NAMES)

def generate_uzcard_humo():
    prefix = random.choice(['8600', '9860'])
    return prefix + fake.numerify('############')

def generate_account_number():
    return fake.numerify('2020########001#####')

def generate_synthetic_data(num_customers=100, max_accounts=3, max_transactions=15):
    customers = []
    
    for _ in range(num_customers):
        first_name, last_name = generate_uzbek_name()
        customer = {
            "customer_id": fake.uuid4(),
            "first_name": first_name,
            "last_name": last_name,
            "phone_number": "+998" + random.choice(['90', '91', '93', '94', '97', '99']) + fake.numerify('#######'),
            "address": fake.address().replace('\n', ', '),
            "accounts": []
        }
        
        num_accs = random.randint(1, max_accounts)
        for _ in range(num_accs):
            account = {
                "account_id": fake.uuid4(),
                "account_number": generate_account_number(),
                "card_number": generate_uzcard_humo(),
                "balance": round(random.uniform(50000.0, 100000000.0), 2),
                "currency": "UZS",
                "status": random.choices(["ACTIVE", "BLOCKED", "CLOSED"], weights=[80, 15, 5])[0],
                "transactions": []
            }
            
            num_txs = random.randint(5, max_transactions)
            for _ in range(num_txs):
                tx_type = random.choice(["CREDIT", "DEBIT"])
                amount = round(random.uniform(5000.0, 5000000.0), 2)
                tx_date = fake.date_time_between(start_date="-1y", end_date="now")
                
                transaction = {
                    "transaction_id": fake.uuid4(),
                    "amount": amount,
                    "transaction_type": tx_type,
                    "counterparty_name": f"{random.choice(UZBEK_FIRST_NAMES)} {random.choice(UZBEK_LAST_NAMES)}",
                    "counterparty_account": generate_account_number(),
                    "transaction_date": tx_date.isoformat(),
                    "description": random.choice([
                        "P2P Transfer", "Salary payment", "Utility bill", "POS Terminal payment",
                        "Internet service", "Cash withdrawal", "Deposit replenishment"
                    ])
                }
                account["transactions"].append(transaction)
                
            customer["accounts"].append(account)
        customers.append(customer)
        
    return customers

if __name__ == "__main__":
    synthetic_banking_data = generate_synthetic_data(num_customers=500)
    
    with open('synthetic_banking_data.json', 'w', encoding='utf-8') as f:
        json.dump(synthetic_banking_data, f, indent=4, ensure_ascii=False)
    
    print(f"Muvaffaqiyatli {len(synthetic_banking_data)} ta mijoz uchun 100% sintetik bank ma'lumotlari yaratildi.")
