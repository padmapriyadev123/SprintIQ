# 🚀 SprintIQ – AI-Powered Agile Project Management System

**SprintIQ** is an AI-powered Agile project management platform designed to simplify software development workflows, improve team collaboration, and provide intelligent insights into project progress.

The platform combines modern web technologies, secure authentication, project and sprint management, task tracking, analytics, and AI-powered predictions to help development teams plan, organize, monitor, and manage their work efficiently.

SprintIQ follows an integrated architecture consisting of a React frontend, Java Spring Boot backend, Python-based AI service, and MongoDB database.

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Project Objectives](#-project-objectives)
4. [Key Features](#-key-features)
5. [Technology Stack](#-technology-stack)
6. [System Architecture](#-system-architecture)
7. [Project Modules](#-project-modules)
8. [AI Integration](#-ai-integration)
9. [Authentication and Security](#-authentication-and-security)
10. [Database Management](#-database-management)
11. [Project Structure](#-project-structure)
12. [Installation and Setup](#-installation-and-setup)
13. [Running the Application](#-running-the-application)
14. [Testing](#-testing)
15. [Deployment](#-deployment)
16. [Environment Configuration](#-environment-configuration)
17. [Future Enhancements](#-future-enhancements)
18. [Learning Outcomes](#-learning-outcomes)
19. [Author and Repository](#-author-and-repository)

---

## 📖 Project Overview

SprintIQ is a web-based Agile project management solution that helps software development teams manage their projects using structured workflows and sprint-based planning.

Traditional project management approaches often require teams to switch between multiple tools to manage tasks, monitor sprint progress, analyze team productivity, and understand project risks.

SprintIQ brings these activities together in one platform.

Users can create projects, organize tasks, assign responsibilities, manage sprints, monitor team workloads, visualize project analytics, and access AI-powered insights.

The application also includes secure user authentication and Google OAuth integration to support protected access.

### What makes SprintIQ different?

- Centralized project and task management.
- Sprint-based Agile workflow management.
- Visual task tracking through a Kanban-style board.
- Analytics and reporting for project monitoring.
- AI-powered insights to support project decisions.
- Team workload and productivity monitoring.
- Secure authentication and authorization.

---

## 🎯 Problem Statement

Software development teams frequently face challenges such as:

- Difficulty tracking tasks across multiple projects.
- Poor visibility into sprint progress.
- Delays in identifying project bottlenecks.
- Uneven distribution of work among team members.
- Manual analysis of project performance.
- Lack of centralized project information.
- Difficulty identifying potential project risks early.

These challenges can reduce productivity and affect project delivery.

**Proposed Solution:**

SprintIQ provides a centralized project management platform that combines task organization, sprint tracking, analytics, and AI-powered insights.

It helps teams understand their current progress, monitor workloads, and make more informed project management decisions.

---

## 🎯 Project Objectives

The main objectives of SprintIQ are:

1. Develop a centralized platform for managing software projects.
2. Implement Agile sprint planning and task management.
3. Provide a visual interface for tracking task progress.
4. Implement secure authentication and role-based access.
5. Integrate Google OAuth authentication.
6. Store and manage application data using MongoDB.
7. Develop a separate Python-based AI service.
8. Provide project analytics and reporting.
9. Monitor team workload and sprint performance.
10. Build a scalable architecture with independent frontend, backend, and AI components.

---

## ✨ Key Features

### 1. User Authentication and Account Management

- User registration and sign-in.
- Secure password handling.
- JWT-based authentication.
- Google OAuth 2.0 login.
- Account recovery functionality.
- Protected application routes.
- Refresh-token-based session management.

### 2. Project Management

- Create and manage projects.
- Organize project information.
- Monitor project progress.
- Access project-specific tasks and sprints.
- Manage project-related activities.

### 3. Task Management

- Create and update tasks.
- Assign tasks to team members.
- Track task status.
- Organize work according to project requirements.
- View task details and progress.

### 4. Sprint Management

- Organize work into development sprints.
- Track sprint progress.
- Monitor sprint completion.
- Visualize sprint performance.
- Manage sprint-related tasks.

### 5. Kanban Board

The Kanban board provides a visual representation of task progress.

It helps team members understand which tasks are pending, currently being worked on, or completed.

### 6. Dashboard

The dashboard provides a centralized overview of project activities.

It brings together project information, sprint progress, task status, analytics, and other important information.

### 7. Analytics and Reports

SprintIQ provides visual analytics to help teams understand project performance.

Examples include:

- Sprint burndown chart.
- Sprint velocity chart.
- Team workload chart.
- Project progress analytics.
- Reports and data visualization.

### 8. AI-Powered Insights

The AI service supports intelligent analysis and project-related predictions.

It is designed to help teams identify patterns, understand project conditions, and make better decisions.

### 9. Notifications

The application includes a notifications module to help users stay informed about relevant activities.

### 10. Team Management

Team-related functionality helps organize members and monitor workload distribution.

---

## 🛠️ Technology Stack

SprintIQ uses different technologies for different responsibilities.

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React.js | User interface |
| Frontend tooling | Vite | Development and build tooling |
| Programming | JavaScript | Frontend functionality |
| Styling | CSS | User interface styling |
| Backend | Java | Server-side programming |
| Backend framework | Spring Boot | REST API development |
| Security | Spring Security | Authentication and authorization |
| Authentication | JWT | Token-based authentication |
| Social login | Google OAuth 2.0 | Google authentication |
| Database | MongoDB | Data storage |
| AI service | Python | AI-related processing |
| AI framework | FastAPI | AI service API |
| Build tool | Maven | Java dependency and build management |
| Package manager | npm | Frontend dependency management |
| Containerization | Docker | Application containerization |
| Version control | Git | Source code management |
| Repository | GitHub | Code hosting and collaboration |

---

## 🏗️ System Architecture

SprintIQ follows a multi-component architecture.

The frontend, backend, AI service, and database have separate responsibilities.

### Architecture Overview

```text
              USER
                |
                v
       REACT FRONTEND
          (Vite)
                |
                | HTTP / REST API
                v
       JAVA SPRING BOOT
            BACKEND
                |
        +-------+-------+
        |       |       |
        v       v       v
      AUTH   PROJECT   TASK
      JWT    SERVICE  SERVICE
        |       |       |
        +-------+-------+
                |
                v
             MONGODB
                |
                |
       BACKEND AI CLIENT
                |
                | HTTP API
                v
        PYTHON AI SERVICE
             FASTAPI
                |
                v
       AI PROCESSING /
       PREDICTION LOGIC
```

### Component Responsibilities

**1. React Frontend**

The frontend is responsible for interacting with users.

It provides:

- Login and registration pages.
- Dashboard.
- Project management interface.
- Task management interface.
- Sprint management interface.
- Analytics and reports.
- Team management interface.
- AI insights interface.

**2. Java Spring Boot Backend**

The backend acts as the main application server.

It handles:

- REST API requests.
- User authentication.
- Authorization.
- Project management.
- Sprint management.
- Task management.
- Database operations.
- Communication with the AI service.

**3. MongoDB Database**

MongoDB stores application data, including user accounts and project-related information.

The Spring Boot backend communicates with MongoDB through its data-access components.

**4. Python FastAPI AI Service**

The AI service is a separate component responsible for AI-related processing.

The backend communicates with this service through HTTP API requests.

This separation allows AI-related functionality to be developed and maintained independently from the main application backend.

---

## 📦 Project Modules

### Frontend Modules

The frontend is developed using React.js.

Important components include:

| Component | Responsibility |
|---|---|
| Landing | Application landing page |
| Signin | User login |
| Signup | User registration |
| Dashboard | Main application dashboard |
| Projects | Project management |
| Board | Kanban task board |
| Backlog | Backlog management |
| Sprints | Sprint management |
| Analytics | Project analytics |
| AiInsights | AI-related insights |
| Reports | Reporting |
| Team | Team management |
| Notifications | Notifications |
| Settings | Application settings |
| Calendar | Calendar interface |

### Backend Modules

The backend is developed using Java and Spring Boot.

Important packages include:

| Package | Responsibility |
|---|---|
| config | Application configuration |
| controller | REST API endpoints |
| dto | Data Transfer Objects |
| entity | Application data models |
| exception | Exception handling |
| repository | Database access |
| security | Authentication and security |
| service | Business logic |
| startup | Application startup operations |
| util | Reusable utility classes |

### AI Service Modules

The AI service is developed using Python and FastAPI.

Important files include:

- `main.py` – AI service application entry point.
- `analytics.py` – Analytics-related logic.
- `models.py` – AI-related models.
- `security.py` – AI service security-related logic.

---

## 🤖 AI Integration

One of the important components of SprintIQ is its separate AI service.

Instead of placing all AI-related functionality directly inside the Java backend, the application uses a Python-based service.

### Why Python for AI?

Python has a strong ecosystem for data processing, machine learning, and AI development.

Separating AI functionality into a dedicated service offers:

- Independent AI development.
- Better separation of responsibilities.
- Easier maintenance.
- Independent service deployment.
- Flexibility to extend AI capabilities.

### How AI Integration Works

1. The user interacts with an AI-related feature in the React frontend.
2. The frontend sends a request to the Java Spring Boot backend.
3. The backend processes the request.
4. The backend's AI client communicates with the Python FastAPI service.
5. The AI service performs the configured processing.
6. The AI service returns a response.
7. The backend handles the response and provides the result to the frontend.
8. The frontend displays the result to the user.

**Important:** The exact AI algorithms and prediction methods depend on the implementation in the AI service source code.

---

## 🔐 Authentication and Security

Security is an important part of SprintIQ.

The application uses Spring Security and JWT-based authentication.

### JWT Authentication

JSON Web Tokens (JWT) are used for token-based authentication.

Typical authentication flow:

1. The user submits login credentials.
2. The backend validates the credentials.
3. The backend generates the appropriate authentication tokens.
4. The client uses the authentication mechanism configured by the application.
5. Protected API requests are authenticated.
6. The JWT authentication filter validates incoming bearer tokens where applicable.
7. Authorized requests proceed to the requested resource.

### Google OAuth 2.0

SprintIQ also supports Google OAuth authentication.

OAuth allows users to authenticate using their Google account without creating a separate application password.

### Spring Security

Spring Security is responsible for protecting application resources and enforcing configured access rules.

### Additional Security Components

The backend contains security-related components for:

- JWT validation.
- OAuth authentication.
- Refresh token management.
- One-time token handling.
- Password policy enforcement.
- Access control.
- Rate limiting.
- OAuth state management.
- Secure cookie handling.

### Environment Variables

Sensitive configuration values should be stored in environment variables.

Examples include:

- MongoDB connection URI.
- JWT secret.
- Google OAuth client ID.
- Google OAuth client secret.
- Email configuration credentials.
- AI service configuration.

Never upload real credentials, API keys, passwords, or secret tokens to GitHub.

---

## 🗄️ Database Management

SprintIQ uses MongoDB as its database.

MongoDB is a NoSQL document-oriented database that stores information in flexible BSON documents.

The backend uses Spring Data MongoDB for database interaction.

The project contains entities and repositories related to:

- User.
- Project.
- Sprint.
- Task.
- Role.
- AI prediction.
- Refresh token.
- One-time token.
- OAuth state.

### Database Workflow

```text
Frontend Request
       |
       v
Spring Boot Controller
       |
       v
Service Layer
       |
       v
Repository Layer
       |
       v
MongoDB Database
       |
       v
Response to Frontend
```

The repository layer handles database operations, while the service layer contains business logic.

---

## 📁 Project Structure

```text
SprintIQ/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── ai-service/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── analytics.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── security.py
│   │
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
│
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── com/sprintiq/
│   │   │   │       ├── config/
│   │   │   │       ├── controller/
│   │   │   │       ├── dto/
│   │   │   │       ├── entity/
│   │   │   │       ├── exception/
│   │   │   │       ├── repository/
│   │   │   │       ├── security/
│   │   │   │       ├── service/
│   │   │   │       ├── startup/
│   │   │   │       └── util/
│   │   │   │
│   │   └── resources/
│   │
│   ├── src/test/
│   ├── pom.xml
│   ├── Dockerfile
│   └── run-backend.ps1
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   └── main.jsx
│   │
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── Dockerfile
│
├── scripts/
│   └── smoke-test.ps1
│
├── .env.example
├── .gitignore
├── docker-compose.yml
├── render.yaml
├── AUTHENTICATION.md
├── DEPLOYMENT.md
├── GOOGLE_OAUTH.md
└── README.md
```

---

## ⚙️ Installation and Setup

### Prerequisites

Install the following software before running SprintIQ:

- Git
- Node.js and npm
- Java JDK compatible with the backend Maven configuration
- Python
- MongoDB
- Maven, if not using the Maven wrapper
- Docker Desktop (optional)

Verify the installations:

```bash
git --version
node --version
npm --version
java -version
python --version
mvn --version
```

### Step 1: Clone the Repository

```bash
git clone https://github.com/padmapriyadev123/SprintIQ.git
```

Navigate into the project:

```bash
cd SprintIQ
```

### Step 2: Configure Environment Variables

Check the example environment files.

Create the required local environment files using the examples provided in the project.

For example, in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

Configure the required values in the local environment file.

Also check the frontend and AI service configuration before starting each component.

Do not commit actual `.env` files.

### Step 3: Configure MongoDB

Make sure MongoDB is running.

Configure the MongoDB connection URI and database name using the backend environment configuration.

Example local MongoDB URI:

```text
mongodb://localhost:27017/sprintiq_db
```

Use the actual configuration expected by the backend application.

### Step 4: Install Frontend Dependencies

```powershell
cd frontend
npm install
```

### Step 5: Install AI Service Dependencies

```powershell
cd ../ai-service
pip install -r requirements.txt
```

### Step 6: Prepare the Backend

Navigate to the backend:

```powershell
cd ../backend
```

Configure the backend environment variables before starting the application.

---

## ▶️ Running the Application

SprintIQ consists of three main application services.

### 1. Start the Backend

Open a terminal in the backend directory.

Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\run-backend.ps1
```

The script loads the backend environment configuration and starts the Spring Boot application.

### 2. Start the Frontend

Open a new terminal:

```powershell
cd frontend
npm run dev
```

Vite starts the frontend development server and displays its local URL in the terminal.

Open the displayed URL in your browser.

### 3. Start the AI Service

Open another terminal:

```powershell
cd ai-service
```

Start the FastAPI application using the entry point and configuration defined in `main.py`.

For example, if the application exposes the FastAPI instance as `app`:

```bash
uvicorn app.main:app --reload
```

Use the configured AI service port and environment variables.

### Important

The frontend, backend, MongoDB, and AI service must be configured to communicate with one another.

Starting only the frontend does not start the backend or AI service.

---

## 🧪 Testing

SprintIQ contains test files for the backend, frontend, and AI service.

### Backend Testing

The backend uses Maven for its build and test lifecycle.

From the backend directory:

```bash
mvn test
```

### Frontend Testing

From the frontend directory:

```bash
npm test
```

Use the test scripts defined in `frontend/package.json`.

### AI Service Testing

From the AI service directory:

```bash
pytest
```

Testing helps verify application functionality and identify issues during development.

---

## 🚀 Deployment

SprintIQ includes deployment-related configuration files.

### Docker

The project contains Dockerfiles for its services and a Docker Compose configuration.

Docker can be used to package application components into containers.

### Deployment Configuration

The repository includes:

- `docker-compose.yml` – Container orchestration configuration.
- `render.yaml` – Render deployment configuration.
- `frontend/vercel.json` – Frontend deployment configuration.

Actual deployment requires configuring environment variables, service URLs, database connectivity, OAuth callback URLs, and other production settings.

Refer to `DEPLOYMENT.md` for detailed deployment instructions.

---

## 🔑 Environment Configuration

SprintIQ uses environment variables to separate sensitive configuration from application source code.

Examples of configuration values include:

| Variable | Purpose |
|---|---|
| MONGODB_URI | MongoDB connection |
| MONGODB_DATABASE | Database name |
| JWT_SECRET | JWT signing secret |
| GOOGLE_CLIENT_ID | Google OAuth client ID |
| GOOGLE_CLIENT_SECRET | Google OAuth client secret |
| AI_SERVICE_URL | AI service endpoint |
| FRONTEND_URL | Frontend application URL |

The actual variable names and required settings should follow the project's `.env.example` and application configuration files.

**Security Note:** Never publish real credentials or production secrets in your repository.

---

## 🔮 Future Enhancements

Possible future improvements for SprintIQ include:

1. Advanced machine learning-based sprint delay prediction.
2. Intelligent task priority recommendations.
3. Automated sprint planning.
4. Advanced team productivity analytics.
5. More detailed project risk detection.
6. Real-time team collaboration.
7. Enhanced notification management.
8. Integration with external development tools.
9. Advanced project performance reports.
10. Improved AI-driven decision support.

---

## 🎓 Learning Outcomes

Developing SprintIQ provides practical experience in:

- Full-stack web application development.
- React component-based architecture.
- Java and Spring Boot backend development.
- REST API design and integration.
- MongoDB database management.
- JWT authentication and Spring Security.
- Google OAuth 2.0 integration.
- Python and FastAPI development.
- Communication between independent services.
- AI service integration.
- Docker-based application packaging.
- Git and GitHub version control.
- Application testing and deployment.

---

## 👩‍💻 Project Information

**Project Name:** SprintIQ

**Project Category:** Full-Stack Web Application

**Domain:** Agile Project Management and Artificial Intelligence

**Frontend:** React.js and Vite

**Backend:** Java and Spring Boot

**AI Service:** Python and FastAPI

**Database:** MongoDB

**Version Control:** Git and GitHub

### GitHub Repository

https://github.com/padmapriyadev123/SprintIQ

---

## ⭐ Support

If you find this project interesting, consider giving the repository a star on GitHub.

**SprintIQ – Making Agile Project Management Smarter with AI!** 🚀
