# Users Collection

Collection: users

Purpose: Store customer and admin account information.

## Fields

| Field           | Type     | Description                                    |
| --------------- | -------- | ---------------------------------------------- |
| \_id            | ObjectId | Unique user identifier                         |
| name            | String   | User's name                                    |
| email           | String   | Normalized email, unique index                 |
| passwordHash    | String   | Hashed password, excluded from default queries |
| role            | String   | customer or admin                              |
| isEmailVerified | Boolean  | Email verification status                      |
| isBlocked       | Boolean  | Account blocking status                        |
| profileImageUrl | String   | Optional profile image URL                     |
| createdAt       | Date     | Account creation timestamp                     |
| updatedAt       | Date     | Last update timestamp                          |

## Indexes

- Unique index on email.

## Security Rules

- Never store plaintext passwords.
- Customer registration must always assign the customer role.
- Only authorized admins can block/unblock accounts.
- Blocked accounts must be denied protected access.

## Registration Rules

- Public registration creates customer accounts only.
- Passwords are hashed using bcrypt.
- New users are initially unverified.
- Email must be unique.
- Registration does not automatically authenticate the customer.
