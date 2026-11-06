require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../src/models/user.model");

const firstNames = [
  "Arjun", "Rahul", "Aditya", "Vikram", "Karan",
  "Rohan", "Aarav", "Dev", "Ishaan", "Kabir",
];

const lastNames = [
  "Sharma", "Patel", "Kumar", "Nair", "Reddy",
  "Menon", "Verma", "Mehta", "Singh", "Das",
];

async function seedCustomers() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("Connected to MongoDB");

    // Generate one password hash for all demo accounts.
    const passwordHash = await bcrypt.hash("KiwoDemo@123", 12);

    const operations = [];

    for (let i = 0; i < 100; i++) {
      const firstName = firstNames[Math.floor(i / 10)];
      const lastName = lastNames[i % 10];

      const name = `${firstName} ${lastName}`;

      const email =
        `${firstName}.${lastName}${String(i + 1).padStart(3, "0")}@example.com`
          .toLowerCase();

      // Create some variety for admin-panel demonstrations.
      const isEmailVerified = i % 5 !== 0;
      const isBlocked = i % 20 === 0;

      // Give customers different registration dates.
      const createdAt = new Date(
        Date.now() - i * 24 * 60 * 60 * 1000
      );

      const customer = {
        name,
        email,
        passwordHash,
        role: "customer",
        isEmailVerified,
        isBlocked,
        profileImageUrl: null,
        sessionVersion: 0,
        addresses: [],
        createdAt,
        updatedAt: createdAt,
        __v: 0,
      };

      operations.push({
        updateOne: {
          filter: { email },
          update: {
            $setOnInsert: customer,
          },
          upsert: true,
        },
      });
    }

const result = await User.bulkWrite(operations, {
  timestamps: false,
});
    console.log("Customer seeding completed!");
    console.log(`New customers inserted: ${result.upsertedCount}`);
    console.log("Existing demo accounts were left unchanged.");
  } catch (error) {
    console.error("Customer seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedCustomers();