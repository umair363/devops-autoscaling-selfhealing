# 🚀 AWS Auto Scaling & Self-Healing Architecture

A production-ready AWS architecture demonstrating High Availability (HA), Load Balancing, and dynamic Auto Scaling (Self-Healing). 

## 🏗 Architecture Diagram

```mermaid
graph TD
    Users((Users)) --> |HTTP Traffic| ALB[Application Load Balancer]
    
    subgraph AWS Cloud [AWS Cloud - eu-north-1]
        ALB -->|Routes to Healthy Targets| TG[Target Group]
        
        subgraph ASG [Auto Scaling Group: Target Tracking Policy 20% CPU]
            TG --> EC2_1[EC2 Instance 1<br/>Ubuntu + Apache]
            TG --> EC2_2[EC2 Instance 2<br/>Ubuntu + Apache]
            TG -.-> |Scales Out to 3| EC2_3[EC2 Instance 3<br/>Ubuntu + Apache]
        end
        
        CW((CloudWatch)) -.->|Monitors CPU| ASG
        LT[Launch Template] -.->|Blueprint for New Instances| ASG
        AMI[(Custom AMI)] -.->|Hard Drive Image| LT
    end
```

## 🛠 Features
- **Custom AMI & Launch Template:** Bootstraps new instances automatically with an Apache web server and our custom application files.
- **Application Load Balancer (ALB):** Distributes incoming traffic across healthy instances spanning multiple Availability Zones.
- **Auto Scaling Group (ASG):** 
  - *Dynamic Scaling:* Uses a CloudWatch Target Tracking Policy to scale out (add servers) when Average CPU exceeds 20%, and scale in (remove servers) when the load drops.
  - *Self-Healing:* Uses ELB health checks to automatically detect and replace crashed or manually terminated instances.
- **Simulated Load Testing:** Successfully tested using `apache2-utils` (`ab`) to simulate 500,000 requests, triggering the high CPU alarm and forcing the system to automatically scale up to its maximum capacity.

## 📂 Project Files
- `aws_autoscaling_lab_guide.md`: The complete, highly detailed click-by-click tutorial of the entire build process, including real-world error troubleshooting (e.g. `apt` vs `yum`, SSH drops).
- `index.html`, `style.css`, `script.js`: The frontend web application served by the AWS instances.
- `CPU_Utilization_*.csv`: The exported CloudWatch data proving the successful load test and scale-in cooldown.
