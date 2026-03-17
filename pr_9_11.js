const express = require('express');
const { nanoid } = require('nanoid');
const bcrypt = require('bcrypt');
const jwt = require("jsonwebtoken");
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
app.use(express.json());

const cors = require('cors');
app.use(cors());

const port = 3000;

// Swagger настройка 
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'API интернет-магазина (JWT авторизация)',
            version: '1.0.0',
            description: 'Документация для сервера из практической работы №8',
        },
        servers: [
            {
                url: `http://localhost:${port}`,
                description: 'Локальный сервер',
            },
        ],
        // Добавляем описание схемы безопасности
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT', // опционально
                },
            },
        },
    },
    apis: ['./pr_9_11.js'], 
};
const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));


const ACCESS_SECRET = "access_secret";
const REFRESH_SECRET = "refresh_secret";

const ACCESS_EXPIRES_IN = "15m";
const REFRESH_EXPIRES_IN = "7d";    

let users = [];
let products = [];

// Создаем начального администратора при запуске сервера
async function createInitialAdmin() {
    // Проверяем, есть ли уже админ в системе
    const adminExists = users.some(u => u.role === "admin");
    if (!adminExists) {
        const adminPassword = "admin123"; // Можно изменить на что-то другое
        const hashedPassword = await hashpassword(adminPassword);
        
        const admin = {
            id: nanoid(),
            email: "admin@example.com",
            first_name: "Admin",
            last_name: "Adminov",
            password: hashedPassword,
            role: "admin"
        };
        
        users.push(admin);
        console.log("✅ Начальный администратор создан:");
        console.log(`   Email: admin@example.com`);
        console.log(`   Пароль: ${adminPassword}`);
        console.log(`   Роль: admin`);
    } else {
        console.log("✅ Администратор уже существует в системе");
    }
}

const refreshTokens = new Set();

function generateAccessToken(user) {
    return jwt.sign(
        {
            sub: user.id,
            email: user.email,
            role: user.role
        },
        ACCESS_SECRET,
        {
            expiresIn: ACCESS_EXPIRES_IN,
        }
    );    
}

function generateRefreshToken(user) {
    return jwt.sign(
        {
            sub: user.id,
            email: user.email,
            role: user.role
        },
        REFRESH_SECRET,
        {
            expiresIn: REFRESH_EXPIRES_IN,
        }
    );
}
// Логгер запросов
app.use((req, res, next) => {
    res.on('finish', () => {
        console.log(`[${new Date().toISOString()}] [${req.method}] ${res.statusCode} ${req.path}`);
        if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
            console.log('Body:', req.body);
        }
    });
    next();
});

// Middleware для защиты маршрутов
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
            return res.status(403).json({error: "Forbidden"});
        }
        next();
    };
}

// Хеширование пароля
async function hashpassword(password) {
    return bcrypt.hash(password, 10);
}

// Проверка пароля
async function varifypassword(password, hash) {
    return bcrypt.compare(password, hash);
}

// Поиск пользователя по email (без отправки ответа, чтобы избежать двойных ответов)
function findUser(email) {
    return users.find(u => u.email === email);
}

/**
 * @swagger
 * /api/auth/registr:
 *   post:
 *     summary: Регистрация нового пользователя
 *     description: Создаёт пользователя с email, именем, фамилией и паролем
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - first_name
 *               - last_name
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               first_name:
 *                 type: string
 *                 example: Иван
 *               last_name:
 *                 type: string
 *                 example: Петров
 *               password:
 *                 type: string
 *                 format: password
 *                 example: secret123
 *     responses:
 *       201:
 *         description: Пользователь успешно создан
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   example: "abc123def456"
 *                 email:
 *                   type: string
 *                   example: user@example.com
 *                 first_name:
 *                   type: string
 *                   example: Иван
 *                 last_name:
 *                   type: string
 *                   example: Петров
 *                 password:
 *                   type: string
 *                   description: Хеш пароля
 *       400:
 *         description: Отсутствуют обязательные поля
 *       409:
 *         description: Пользователь с таким email уже существует
 */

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
        role: "user" 
    };

    users.push(newUser);
    
    // Возвращаем пользователя без пароля
    const { password: _, ...userWithoutPassword } = newUser;
    res.status(201).json({
        message: "Регистрация успешна",
        user: userWithoutPassword
    });
});

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Вход пользователя
 *     description: Проверяет email и пароль, возвращает JWT-токены
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: secret123
 *     responses:
 *       200:
 *         description: Успешная аутентификация, возвращается пара токенов
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                 refreshToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *       400:
 *         description: Отсутствуют email или пароль
 *       401:
 *         description: Неверный пароль
 *       404:
 *         description: Пользователь не найден
 */ 

app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: "email and password are required" });
    }

    const user = findUser(email);
    if (!user) {
        return res.status(404).json({ error: "user not found" });
    }

    // Проверяем, не заблокирован ли пользователь
    if (user.blocked) {
        return res.status(403).json({ error: "Account is blocked" });
    }

    const isAuthenticated = await varifypassword(password, user.password);
    if (!isAuthenticated) {
        return res.status(401).json({ error: "not authenticated" });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    refreshTokens.add(refreshToken);

    res.json({ 
        accessToken,
        refreshToken
    });
});

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Обновить пару токенов
 *     description: Принимает валидный refresh-токен (в теле запроса) и выдаёт новую пару access + refresh. Старый refresh-токен при этом становится недействительным.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Действующий refresh-токен
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *     responses:
 *       200:
 *         description: Новая пара токенов
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                 refreshToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *       400:
 *         description: Отсутствует refreshToken в теле запроса
 *       401:
 *         description: Недействительный или просроченный refresh-токен, либо пользователь не найден
 */

app.post("/api/auth/refresh", (req, res) => {
    const { refreshToken } = req.body;
    if (!refreshToken) {
        return res.status(400).json({error: "refreshToken is required"});
    }
    if (!refreshTokens.has(refreshToken)) {
        return res.status(401).json({error: "Invalid refresh token"});
    }
    try {
        const payload = jwt.verify(refreshToken, REFRESH_SECRET);
        const user = users.find(u => u.id == payload.sub);
        if (!user) {
            return res.status(401).json({
                error: "User not found",
            });
        }
        refreshTokens.delete(refreshToken);

        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        refreshTokens.add(newRefreshToken);

        res.json({
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        });
    } catch (err) {
        return res.status(401).json({
            error: "Invalid or expired refresh token",
        });
    }
})

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Получить данные текущего пользователя
 *     description: Возвращает информацию о пользователе, соответствующему токену (требуется Bearer-токен)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Информация о пользователе
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   example: "abc123def456"
 *                 username:
 *                   type: string
 *                   example: user@example.com
 *       401:
 *         description: Отсутствует или недействителен токен
 *       404:
 *         description: Пользователь не найден (возможно, удалён)
 */

app.get("/api/auth/me", authMiddleware, roleMiddleware(["user", "seller", "admin"]), (req, res) => {
    const userId = req.user.sub;
    const user = users.find(u => u.id === userId);
    if (!user) {
        return res.status(404).json({ error: "User not found" });
    }
    // ИСПРАВЛЕНО: добавляем role
    res.json({ 
        id: user.id, 
        email: user.email,
        role: user.role   // ← вот это ключевое!
    });
});

app.get("/api/users", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    const usersWithoutPass = users.map(({ password, ...rest }) => rest);
    res.json({
        message: "Список пользователей",
        users: usersWithoutPass
    });
});

app.get("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    const user = users.find(u => u.id === req.params.id);
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    const { password, ...userWithoutPass } = user;
    res.json({
        message: "Информация о пользователе",
        user: userWithoutPass
    });
});

app.put("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    const { id } = req.params;
    const { email, first_name, last_name, role } = req.body; // можно обновлять роль
    
    if (!email || !first_name || !last_name) {
        return res.status(400).json({ error: "email, first_name and last_name are required" });
    }

    const userIndex = users.findIndex(u => u.id === id);
    if (userIndex === -1) {
        return res.status(404).json({ error: "User not found" });
    }

    // Обновляем только переданные поля, сохраняя пароль и остальные данные
    const updatedUser = {
        ...users[userIndex], // берем все старые данные (включая пароль и роль)
        email: email || users[userIndex].email,
        first_name: first_name || users[userIndex].first_name,
        last_name: last_name || users[userIndex].last_name,
        role: role || users[userIndex].role // если роль не передана, оставляем старую
    };

    users[userIndex] = updatedUser;
    
    // Возвращаем без пароля
    const { password, ...userWithoutPass } = updatedUser;
    res.json({
        message: "Пользователь обновлен",
        user: userWithoutPass
    });
});

app.patch("/api/users/:id/block", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    const userIndex = users.findIndex(u => u.id === req.params.id);
    if (userIndex === -1) {
        return res.status(404).json({ error: "User not found" });
    }

    // Добавляем поле blocked: true (если его нет, добавим)
    users[userIndex].blocked = true;
    
    // Удаляем все refresh-токены этого пользователя
    refreshTokens.forEach(token => {
        try {
            const payload = jwt.verify(token, REFRESH_SECRET);
            if (payload.sub === req.params.id) refreshTokens.delete(token);
        } catch {}
    });

    res.json({ 
        message: "Пользователь заблокирован",
        user: { id: users[userIndex].id, email: users[userIndex].email, blocked: true }
    });
});

// Оставляем DELETE для обратной совместимости, но перенаправляем на блокировку
app.delete("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    // Перенаправляем на блокировку
    const userIndex = users.findIndex(u => u.id === req.params.id);
    if (userIndex === -1) {
        return res.status(404).json({ error: "User not found" });
    }
    
    users[userIndex].blocked = true;
    
    refreshTokens.forEach(token => {
        try {
            const payload = jwt.verify(token, REFRESH_SECRET);
            if (payload.sub === req.params.id) refreshTokens.delete(token);
        } catch {}
    });
    
    res.status(200).json({ message: "Пользователь заблокирован" });
});


/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Добавить новый товар
 *     description: Создаёт товар с названием, категорией, описанием и ценой (доступен без аутентификации)
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - category
 *               - description
 *               - price
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Кот"
 *               category:
 *                 type: string
 *                 example: "Животные"
 *               description:
 *                 type: string
 *                 example: "Пушистый"
 *               price:
 *                 type: string
 *                 example: "1000"
 *     responses:
 *       201:
 *         description: Товар успешно создан
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 title:
 *                   type: string
 *                 category:
 *                   type: string
 *                 description:
 *                   type: string
 *                 price:
 *                   type: string
 *       400:
 *         description: Отсутствуют обязательные поля
 */

app.post("/api/products", authMiddleware, roleMiddleware(["seller", "admin"]), (req, res) => {
    const { title, category, description, price } = req.body;
    if (!title || !category || !description || !price) {
        return res.status(400).json({ error: "title, category, description and price are required" });
    }
    const newProduct = {
        id: nanoid(),
        title,
        category,
        description,
        price
    };
    products.push(newProduct);
    res.status(201).json({
        message: "Protected route for seller or admin",
        newProduct
    });
});

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Получить список всех товаров
 *     description: Возвращает массив всех товаров (доступно без аутентификации)
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: Успешный ответ
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                   title:
 *                     type: string
 *                   category:
 *                     type: string
 *                   description:
 *                     type: string
 *                   price:
 *                     type: string
 */
app.get("/api/products", authMiddleware, roleMiddleware(["user", "seller", "admin"]), (req, res) => {
    res.json({
        message: "Protected route for user or seller or admin",
        products
    });
});

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Получить товар по ID
 *     description: Возвращает один товар по его уникальному идентификатору (требуется Bearer-токен)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID товара
 *     responses:
 *       200:
 *         description: Товар найден
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 title:
 *                   type: string
 *                 category:
 *                   type: string
 *                 description:
 *                   type: string
 *                 price:
 *                   type: string
 *       401:
 *         description: Отсутствует или недействителен токен
 *       404:
 *         description: Товар не найден
 */
app.get("/api/products/:id", authMiddleware, roleMiddleware(["user", "seller", "admin"]), (req, res) => {
    const product = products.find(p => p.id === req.params.id);
    if (!product) {
        return res.status(404).json({ error: 'Product not found' });
    }
    res.json({
        message: "Protected route for user or seller or admin",
        product
    });
});

/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Полностью обновить товар
 *     description: Заменяет все поля товара по ID (требуется Bearer-токен)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID товара
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - category
 *               - description
 *               - price
 *             properties:
 *               title:
 *                 type: string
 *               category:
 *                 type: string
 *               description:
 *                 type: string
 *               price:
 *                 type: string
 *     responses:
 *       200:
 *         description: Товар обновлён
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 title:
 *                   type: string
 *                 category:
 *                   type: string
 *                 description:
 *                   type: string
 *                 price:
 *                   type: string
 *       400:
 *         description: Отсутствуют обязательные поля
 *       401:
 *         description: Отсутствует или недействителен токен
 *       404:
 *         description: Товар не найден
 */
app.put("/api/products/:id", authMiddleware, roleMiddleware(["seller", "admin"]), (req, res) => {
    const { id } = req.params;
    const { title, category, description, price } = req.body;
    if (!title || !category || !description || !price) {
        return res.status(400).json({ error: "title, category, description and price are required" });
    }

    const productIndex = products.findIndex(p => p.id === id);
    if (productIndex === -1) {
        return res.status(404).json({ error: "Product not found" });
    }

    const updatedProduct = {
        id,
        title,
        category,
        description,
        price
    };

    products[productIndex] = updatedProduct;
    res.json({
        message: "Protected route for seller or admin",
        updatedProduct
    });
});

/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Удалить товар
 *     description: Удаляет товар по его ID (требуется Bearer-токен)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID товара
 *     responses:
 *       204:
 *         description: Товар успешно удалён (нет содержимого)
 *       401:
 *         description: Отсутствует или недействителен токен
 *       404:
 *         description: Товар не найден
 */
app.delete("/api/products/:id", authMiddleware, roleMiddleware(["admin"]), (req, res) => {
    const index = products.findIndex(p => p.id === req.params.id);
    if (index === -1) {
        return res.status(404).json({ error: "Product not found" });
    }
    products.splice(index, 1);
    res.status(204).send();
});

// Запуск сервера
app.listen(port, async () => {
    await createInitialAdmin();
    console.log(`Сервер запущен на http://localhost:${port}`);
    console.log(`Swagger UI доступен по адресу http://localhost:${port}/api-docs`);
});