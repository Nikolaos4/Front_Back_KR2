const express = require('express');
const { nanoid } = require('nanoid');
const bcrypt = require('bcrypt');
const jwt = require("jsonwebtoken");
const { createClient } = require("redis");

const app = express();
app.use(express.json());

const cors = require('cors');
app.use(cors());

const port = 3000;

// ---------- Секреты и настройки токенов ----------
const ACCESS_SECRET = "access_secret";
const REFRESH_SECRET = "refresh_secret";
const ACCESS_EXPIRES_IN = "15m";
const REFRESH_EXPIRES_IN = "7d";




// ---------- Redis ----------
const redisClient = createClient({ url: "redis://127.0.0.1:6379" });
redisClient.on("error", (err) => console.error("Redis error:", err));

// ---------- Константы кэширования ----------
const USERS_CACHE_TTL = 60;      // 1 минута
const PRODUCTS_CACHE_TTL = 600;  // 10 минут




// ---------- Данные в памяти ----------
let users = [];
let products = [];
const refreshTokens = new Set();

// ---------- Функции JWT ----------
function generateAccessToken(user) {
    return jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        ACCESS_SECRET,
        { expiresIn: ACCESS_EXPIRES_IN }
    );
}

function generateRefreshToken(user) {
    return jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        REFRESH_SECRET,
        { expiresIn: REFRESH_EXPIRES_IN }
    );
}

// ---------- Middleware ----------
function authMiddleware(req, res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ error: "Missing or invalid Authorization header" });
    }
    try {
        const payload = jwt.verify(token, ACCESS_SECRET);
        req.user = payload;
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
}

function roleMiddleware(allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ error: "Forbidden" });
        }
        next();
    };
}








// ---------- Кэширование ----------
function cacheMiddleware(keyBuilder, ttl) {
    return async (req, res, next) => {
        try {
            const key = keyBuilder(req);
            const cached = await redisClient.get(key);
            if (cached) {
                return res.json({ source: "cache", data: JSON.parse(cached) });
            }
            req.cacheKey = key;
            req.cacheTTL = ttl;
            next();
        } catch (err) {
            console.error("Cache read error:", err);
            next();
        }
    };
}

async function saveToCache(key, data, ttl) {
    try {
        await redisClient.set(key, JSON.stringify(data), { EX: ttl });
    } catch (err) {
        console.error("Cache save error:", err);
    }
}

async function invalidateUsersCache(userId = null) {
    try {
        await redisClient.del("users:all");
        if (userId) await redisClient.del(`users:${userId}`);
    } catch (err) {
        console.error("Users cache invalidate error:", err);
    }
}

async function invalidateProductsCache(productId = null) {
    try {
        await redisClient.del("products:all");
        if (productId) await redisClient.del(`products:${productId}`);
    } catch (err) {
        console.error("Products cache invalidate error:", err);
    }
}







// ---------- Хеширование паролей ----------
async function hashpassword(password) { return bcrypt.hash(password, 10); }
async function verifyPassword(password, hash) { return bcrypt.compare(password, hash); }
function findUser(email) { return users.find(u => u.email === email); }

// ---------- Создание администратора при запуске ----------
async function createInitialAdmin() {
    const adminExists = users.some(u => u.role === "admin");
    if (!adminExists) {
        const adminPassword = "admin123";
        const hashedPassword = await hashpassword(adminPassword);
        const admin = {
            id: nanoid(),
            email: "admin@example.com",
            first_name: "Admin",
            last_name: "Adminov",
            password: hashedPassword,
            role: "admin",
            blocked: false
        };
        users.push(admin);
        console.log("✅ Администратор создан: admin@example.com / admin123");
    }
}

// ---------- AUTH маршруты ----------
app.post("/api/auth/registr", async (req, res) => {
    const { email, first_name, last_name, password } = req.body;
    if (!email || !first_name || !last_name || !password) {
        return res.status(400).json({ error: "email, first_name, last_name and password are required" });
    }
    if (users.some(u => u.email === email)) {
        return res.status(409).json({ error: "email already exists" });
    }
    const newUser = {
        id: nanoid(),
        email,
        first_name,
        last_name,
        password: await hashpassword(password),
        role: "user",
        blocked: false
    };
    users.push(newUser);
    const { password: _, ...userWithoutPassword } = newUser;
    res.status(201).json(userWithoutPassword);
});

app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "email and password are required" });
    const user = findUser(email);
    if (!user) return res.status(404).json({ error: "user not found" });
    if (user.blocked) return res.status(403).json({ error: "Account is blocked" });
    const isAuthenticated = await verifyPassword(password, user.password);
    if (!isAuthenticated) return res.status(401).json({ error: "not authenticated" });
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    refreshTokens.add(refreshToken);
    res.json({ accessToken, refreshToken });
});

app.post("/api/auth/refresh", (req, res) => {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: "refreshToken is required" });
    if (!refreshTokens.has(refreshToken)) return res.status(401).json({ error: "Invalid refresh token" });
    try {
        const payload = jwt.verify(refreshToken, REFRESH_SECRET);
        const user = users.find(u => u.id == payload.sub);
        if (!user) return res.status(401).json({ error: "User not found" });
        refreshTokens.delete(refreshToken);
        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);
        refreshTokens.add(newRefreshToken);
        res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired refresh token" });
    }
});

app.get("/api/auth/me", authMiddleware, roleMiddleware(["user", "seller", "admin"]), (req, res) => {
    const user = users.find(u => u.id === req.user.sub);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ id: user.id, email: user.email, role: user.role });
});







// ---------- USERS маршруты с кэшированием ----------
app.get("/api/users",
    authMiddleware,
    roleMiddleware(["admin"]),
    cacheMiddleware(() => "users:all", USERS_CACHE_TTL),
    async (req, res) => {
        const data = users.map(({ password, ...rest }) => rest);
        await saveToCache(req.cacheKey, data, req.cacheTTL);
        res.json({ source: "server", data });
    }
);

app.get("/api/users/:id",
    authMiddleware,
    roleMiddleware(["admin"]),
    cacheMiddleware((req) => `users:${req.params.id}`, USERS_CACHE_TTL),
    async (req, res) => {
        const user = users.find(u => u.id === req.params.id);
        if (!user) return res.status(404).json({ error: "User not found" });
        const { password, ...userWithoutPass } = user;
        await saveToCache(req.cacheKey, userWithoutPass, req.cacheTTL);
        res.json({ source: "server", data: userWithoutPass });
    }
);

app.put("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), async (req, res) => {
    const { id } = req.params;
    const { email, first_name, last_name, role } = req.body;
    const userIndex = users.findIndex(u => u.id === id);
    if (userIndex === -1) return res.status(404).json({ error: "User not found" });
    const updatedUser = {
        ...users[userIndex],
        email: email || users[userIndex].email,
        first_name: first_name || users[userIndex].first_name,
        last_name: last_name || users[userIndex].last_name,
        role: role || users[userIndex].role
    };
    users[userIndex] = updatedUser;
    await invalidateUsersCache(id);
    const { password, ...userWithoutPass } = updatedUser;
    res.json(userWithoutPass);
});

app.delete("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), async (req, res) => {
    const userIndex = users.findIndex(u => u.id === req.params.id);
    if (userIndex === -1) return res.status(404).json({ error: "User not found" });
    users[userIndex].blocked = true;
    // Удаляем refresh‑токены заблокированного пользователя
    for (const token of refreshTokens) {
        try {
            const payload = jwt.verify(token, REFRESH_SECRET);
            if (payload.sub === req.params.id) refreshTokens.delete(token);
        } catch {}
    }
    await invalidateUsersCache(req.params.id);
    res.status(200).json({ message: "User blocked" });
});

// ---------- PRODUCTS маршруты с кэшированием ----------
app.get("/api/products",
    authMiddleware,
    roleMiddleware(["user", "seller", "admin"]),
    cacheMiddleware(() => "products:all", PRODUCTS_CACHE_TTL),
    async (req, res) => {
        await saveToCache(req.cacheKey, products, req.cacheTTL);
        res.json({ source: "server", data: products });
    }
);

app.get("/api/products/:id",
    authMiddleware,
    roleMiddleware(["user", "seller", "admin"]),
    cacheMiddleware((req) => `products:${req.params.id}`, PRODUCTS_CACHE_TTL),
    async (req, res) => {
        const product = products.find(p => p.id === req.params.id);
        if (!product) return res.status(404).json({ error: "Product not found" });
        await saveToCache(req.cacheKey, product, req.cacheTTL);
        res.json({ source: "server", data: product });
    }
);

app.post("/api/products",
    authMiddleware,
    roleMiddleware(["seller", "admin"]),
    async (req, res) => {
        const { title, category, description, price } = req.body;
        if (!title || !category || !description || !price) {
            return res.status(400).json({ error: "title, category, description and price are required" });
        }
        const newProduct = { id: nanoid(), title, category, description, price };
        products.push(newProduct);
        await invalidateProductsCache();
        res.status(201).json(newProduct);
    }
);

app.put("/api/products/:id",
    authMiddleware,
    roleMiddleware(["seller", "admin"]),
    async (req, res) => {
        const { id } = req.params;
        const { title, category, description, price } = req.body;
        const productIndex = products.findIndex(p => p.id === id);
        if (productIndex === -1) return res.status(404).json({ error: "Product not found" });
        const updatedProduct = { id, title, category, description, price };
        products[productIndex] = updatedProduct;
        await invalidateProductsCache(id);
        res.json(updatedProduct);
    }
);

app.delete("/api/products/:id",
    authMiddleware,
    roleMiddleware(["admin"]),
    async (req, res) => {
        const index = products.findIndex(p => p.id === req.params.id);
        if (index === -1) return res.status(404).json({ error: "Product not found" });
        products.splice(index, 1);
        await invalidateProductsCache(req.params.id);
        res.status(204).send();
    }
);

// ---------- Запуск сервера ----------
async function initRedis() {
    await redisClient.connect();
    console.log("✅ Redis connected");
}

initRedis().then(async () => {
    await createInitialAdmin();
    app.listen(port, () => {
        console.log(`🚀 Сервер запущен на http://localhost:${port}`);
    });
});