# JWT Configuration Guide - Production Setup

## Issue Summary
The 401 "Token is not valid" error in production occurs when the `JWT_SECRET` environment variable is not properly configured. Tokens signed with one secret cannot be verified with a different secret.

## Root Cause
- **Local environment**: Uses `JWT_SECRET=your_super_secret_jwt_key_min_32_chars_production` from `.env`
- **Production environment**: If `JWT_SECRET` is not set in Hostinger environment variables, authentication fails
- **Security issue**: The default fallback of `'secret'` was insecure and removed

## Solution: Set JWT_SECRET in Production

### Option 1: Hostinger Control Panel (Recommended)

1. **Log in to Hostinger**
2. Navigate to **Hosting > Select Your Domain > SSH Access & Environment**
3. Look for **Environment Variables** section
4. Add a new environment variable:
   - **Name**: `JWT_SECRET`
   - **Value**: Generate a strong secret (see below)
5. **Save** and restart your application

### Option 2: Via .env File in Production

If you deploy the code with a `.env` file:

```bash
# In your production server, create/update server/.env
JWT_SECRET=your-strong-secret-key-min-32-characters-long
PORT=3000
DB_HOST=your_production_db_host
DB_USER=your_production_db_user
DB_PASSWORD=your_production_db_password
DB_NAME=your_production_db_name
```

### Generate a Strong JWT Secret

Use one of these methods:

#### Method 1: Using Node.js
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

#### Method 2: Using OpenSSL
```bash
openssl rand -hex 32
```

#### Method 3: Online generator (not recommended for production, but for reference)
https://jibril.net/random-hex-generator

**Example strong secret:**
```
a7f8c9d2e1b5a4c8f9e2d7a1b5c8f9e2a1d5c9f7e2b8a4d1c5f9e3a7b2c6d
```

## Implementation Checklist

- [ ] **Locally**: Update `server/.env` with a strong `JWT_SECRET`
- [ ] **Test locally**: Restart server and test login/approval endpoints
- [ ] **Generate production secret**: Use one of the methods above
- [ ] **Production setup**: Add `JWT_SECRET` to Hostinger environment variables
- [ ] **Restart production app**: Ensure changes take effect
- [ ] **Test in production**: Verify authentication works with Postman or frontend

## Verification Steps

### Local Testing
```bash
cd server
npm start
# Login should work and return a valid token
# API requests with that token should succeed
```

### Production Testing
1. **Login endpoint**: Should return a token
2. **Admin approval endpoint**: 
   ```
   PUT https://smbfnc.com/api/admin/users/{id}/approve
   Header: Authorization: Bearer <token>
   Response: Should be 200 OK, not 401
   ```

## Security Best Practices

1. **Never commit secrets**: Don't store `JWT_SECRET` in version control
2. **Unique per environment**: Use different secrets for dev/staging/production
3. **Minimum length**: Use at least 32 characters
4. **Rotate periodically**: Consider rotating the secret every 6-12 months
5. **Use strong randomization**: Always use cryptographic random generation

## Debugging

If you still get "Token is not valid" after setting `JWT_SECRET`:

1. **Check if JWT_SECRET is actually set**:
   ```bash
   echo $JWT_SECRET  # On Hostinger, check environment settings
   ```

2. **Check server logs** for:
   ```
   ERROR: JWT_SECRET is not set in environment variables!
   ```

3. **Verify token hasn't expired**: Tokens expire after 24 hours
   - If token is old, request a new one by logging in again

4. **Check token was signed with same secret**: 
   - If someone signed a token with the old `'secret'` value, it won't work with new `JWT_SECRET`
   - Users will need to log in again to get a token signed with the correct secret

## Related Files Modified

- `server/.env` - Updated JWT_SECRET placeholder
- `server/middleware/adminAuth.js` - Enhanced JWT verification with error logging
- `server/middleware/auth.js` - Enhanced JWT verification with error logging  
- `server/routes/auth.js` - Enhanced JWT verification with error logging

## Questions?

Check your production server logs for:
- "WARNING: JWT_SECRET is not set" - Means environment variable not configured
- "ERROR: JWT_SECRET is not set" - Same as above
- "Token verification error: invalid signature" - Secret mismatch
- "Token verification error: jwt expired" - Token has expired (24 hour expiration)
