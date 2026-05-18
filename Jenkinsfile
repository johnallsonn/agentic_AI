pipeline {
    agent any

    environment {
        // ─── Server Credentials (configure in Jenkins > Credentials) ───
        EC2_HOST        = credentials('ec2-host')          // e.g., 13.234.xx.xx or yourdomain.com
        EC2_USER        = credentials('ec2-user')          // e.g., ubuntu
        EC2_CREDENTIALS = credentials('ec2-ssh-password')  // SSH password (Username+Password credential)
        
        // ─── Docker Registry (optional — if using DockerHub/ECR) ───
        // DOCKER_REGISTRY = credentials('docker-registry')
        
        // ─── App Config ───
        DOMAIN_URL      = credentials('domain-url')        // e.g., https://research.yourdomain.com
        APP_DIR         = '/opt/agentic-ai'
        REPO_URL        = 'https://github.com/johnallsonn/agentic_AI.git'
        REPO_BRANCH     = 'main'
    }

    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('🔍 Checkout') {
            steps {
                checkout scm
            }
        }

        stage('🧪 Lint & Validate') {
            steps {
                echo '✅ Validating docker-compose file...'
                sh 'docker compose config -q || true'
            }
        }

        stage('📦 Deploy to EC2') {
            steps {
                script {
                    // Install sshpass for password-based SSH (no .pem needed)
                    sh 'which sshpass || apt-get update && apt-get install -y sshpass || true'

                    def sshCmd = "sshpass -p '${EC2_CREDENTIALS_PSW}' ssh -o StrictHostKeyChecking=no ${EC2_USER}@${EC2_HOST}"
                    def scpCmd = "sshpass -p '${EC2_CREDENTIALS_PSW}' scp -o StrictHostKeyChecking=no -r"

                    echo '🚀 Step 1: Preparing server directories...'
                    sh """
                        ${sshCmd} "
                            sudo mkdir -p ${APP_DIR}
                            sudo chown -R \\\$(whoami):\\\$(whoami) ${APP_DIR}
                        "
                    """

                    echo '📂 Step 2: Pulling latest code on server...'
                    sh """
                        ${sshCmd} "
                            if [ -d '${APP_DIR}/.git' ]; then
                                cd ${APP_DIR} && git fetch origin && git checkout ${REPO_BRANCH} && git pull origin ${REPO_BRANCH}
                            else
                                git clone -b ${REPO_BRANCH} ${REPO_URL} ${APP_DIR}
                            fi
                        "
                    """

                    echo '📋 Step 3: Uploading environment files...'
                    // Copy the .env files to the server
                    sh """
                        ${scpCmd} ui-agent-backend/.env ${EC2_USER}@${EC2_HOST}:${APP_DIR}/ui-agent-backend/.env
                    """

                    echo '🐳 Step 4: Building and deploying containers...'
                    sh """
                        ${sshCmd} "
                            cd ${APP_DIR}
                            export DOMAIN_URL=${DOMAIN_URL}
                            
                            # Stop existing containers
                            docker compose down --remove-orphans || true
                            
                            # Build and start fresh
                            docker compose build --no-cache
                            docker compose up -d
                            
                            # Wait for health check
                            echo 'Waiting for services to start...'
                            sleep 15
                            
                            # Verify
                            docker compose ps
                            echo ''
                            echo '=== Backend Health Check ==='
                            curl -sf http://localhost:8000/health && echo ' ✅ Backend is UP' || echo ' ❌ Backend is DOWN'
                        "
                    """
                }
            }
        }

        stage('🔒 SSL Setup (First Deploy Only)') {
            when {
                expression {
                    return params.SETUP_SSL ?: false
                }
            }
            steps {
                script {
                    def sshCmd = "sshpass -p '${EC2_CREDENTIALS_PSW}' ssh -o StrictHostKeyChecking=no ${EC2_USER}@${EC2_HOST}"

                    sh """
                        ${sshCmd} "
                            cd ${APP_DIR}
                            chmod +x init-ssl.sh
                            ./init-ssl.sh
                        "
                    """
                }
            }
        }

        stage('✅ Verify Deployment') {
            steps {
                script {
                    def sshCmd = "sshpass -p '${EC2_CREDENTIALS_PSW}' ssh -o StrictHostKeyChecking=no ${EC2_USER}@${EC2_HOST}"

                    sh """
                        ${sshCmd} "
                            echo '=== Running Containers ==='
                            docker compose -f ${APP_DIR}/docker-compose.yml ps

                            echo ''
                            echo '=== Container Logs (last 20 lines) ==='
                            docker logs agentic-backend --tail 20 2>&1 || true
                            
                            echo ''
                            echo '=== Disk Usage ==='
                            df -h / | tail -1
                            
                            echo ''
                            echo '=== Memory Usage ==='
                            free -h | head -2
                        "
                    """
                }
            }
        }
    }

    parameters {
        booleanParam(name: 'SETUP_SSL', defaultValue: false, description: 'Run SSL certificate setup (first deployment only)')
    }

    post {
        success {
            echo """
            ═══════════════════════════════════════
            ✅ DEPLOYMENT SUCCESSFUL
            ═══════════════════════════════════════
            🌐 App URL: ${DOMAIN_URL}
            🔧 Backend: http://${EC2_HOST}:8000/health
            ═══════════════════════════════════════
            """
        }
        failure {
            echo '❌ Deployment FAILED. Check the logs above for details.'
        }
        always {
            cleanWs()
        }
    }
}
