import asyncio
import sys
import os

# Ensure backend package can be imported
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.core.database import init_db, AsyncSessionLocal
from backend.app.services.auth_service import auth_service
from backend.app.services.medicine_service import medicine_service


async def main():
    print("Initializing database tables...")
    await init_db()
    print("Seeding demo accounts and importing the medicine reference catalog...")
    async with AsyncSessionLocal() as session:
        await auth_service.seed_demo_accounts_if_empty(session)
        await medicine_service.import_dataset_if_needed(session)
    print("Database initialization and import completed successfully!")


if __name__ == "__main__":
    asyncio.run(main())
