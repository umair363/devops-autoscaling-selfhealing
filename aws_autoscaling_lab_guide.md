# The Ultimate Guide: AWS Auto Scaling & Load Balancing (Lab 2)

This is the click-by-click, command-by-command tutorial of how we built a Highly Available (HA) and Scalable web architecture from scratch. We transitioned from a single static server to a self-healing, auto-scaling fleet that dynamically reacts to user traffic.

---

## Phase 1: Launching the Golden Image (Base Instance)
Before we can auto-scale anything, we need a perfect "master copy" (a template) of what our server should look like.

1. **Launch the Initial EC2 Instance:**
   - Go to AWS Console > **EC2** > **Launch instances**.
   - Name: `Base-Template-Instance`.
   - OS: **Ubuntu LTS** (Free Tier).
   - Instance Type: `t3.micro`.
   - Key pair: Selected our existing key pair (`key.pem`).
   - Network settings: Enabled Auto-assign Public IP.
   - Security Group: Allowed HTTP (Port 80) and SSH (Port 22).

2. **The First Problem: Amazon Linux vs Ubuntu**
   - **The Problem:** We originally tried using a User Data script with `yum install httpd` while launching an Ubuntu instance. The instance launched, but navigating to the IP address gave `ERR_CONNECTION_REFUSED`.
   - **The Fix:** `yum` and `httpd` are specific to Amazon Linux. Because we chose Ubuntu, we needed to use `apt` and `apache2`. We terminated the broken instance and launched a new one with the correct Ubuntu script.

   **Correct Ubuntu User Data Script:**
   ```bash
   #!/bin/bash
   apt-get update -y
   apt-get install -y apache2
   systemctl start apache2
   systemctl enable apache2
   ```

3. **Uploading Custom Web Files (SCP):**
   - We wanted our custom `index.html`, `style.css`, and `script.js` on the server instead of the basic default page.
   - **The Problem:** The SCP command (`scp -i key.pem index.html ubuntu@<IP>:~`) failed midway with `client_loop: send disconnect: Connection reset`.
   - **The Fix:** `t3.micro` instances can choke during their initial boot sequences, dropping connections. We bypassed the timeout and forced the SCP transfer again successfully.
   - We then SSH'd into the instance and moved the files to the web directory:
     ```bash
     sudo mv index.html style.css script.js /var/www/html/
     ```

---

## Phase 2: Creating the Custom AMI (Amazon Machine Image)
Auto Scaling needs a snapshot of a working hard drive so every new server comes pre-installed with the website. Without this, Auto Scaling would just launch blank, empty servers.

1. **Create the Snapshot:**
   - In EC2 Console, select `Base-Template-Instance`.
   - Click **Actions** > **Image and templates** > **Create image**.
   - Name: `Lab-Web-App-AMI`.
   - Click **Create image** and wait for the status to become **Available** under the AMIs menu.

---

## Phase 3: The Launch Template (The Blueprint)
The AMI contains the software, but the Launch Template tells Auto Scaling *how* to configure the server hardware.

1. **Create Launch Template:**
   - Go to **EC2** > **Launch Templates** > **Create launch template**.
   - Name: `Lab-Web-App-Template`.
   - AMI: Select the `Lab-Web-App-AMI` from the "My AMIs" tab.
   - Instance type: `t3.micro`.
   - Key pair: Selected existing key.
   - Network settings:
     - **The Problem:** AWS throws a red error if you define a security group in the main section AND define a Network Interface simultaneously.
     - **The Fix:** We ensured the Security Group (`launch-wizard-2`) was only defined in the main settings, and enabled **Auto-assign public IP** in the Advanced Network settings without conflicting interfaces.
   - Click **Create launch template**.

---

## Phase 4: Application Load Balancer & Target Group
If we have 3 servers running at once, users need a single URL to visit.

1. **Create Target Group (The Roster):**
   - Go to **Load Balancing** > **Target Groups** > **Create target group**.
   - Type: Instances | Name: `Lab-Web-App-TG` | Port: 80 | VPC: Default.
   - **Action:** Skipped manually registering instances. Auto Scaling does this dynamically.

2. **Create ALB (The Front Door):**
   - Go to **Load Balancers** > **Create Load Balancer** > **ALB**.
   - Name: `Lab-Web-App-ALB`. Internet-facing.
   - Network mapping: Checked at least TWO Availability Zones (e.g., `eu-north-1a` and `eu-north-1b`) as ALBs require high availability.
   - Security Group: Selected `launch-wizard-2` (allows HTTP).
   - Listeners: Forward Port 80 traffic to `Lab-Web-App-TG`.

---

## Phase 5: The Auto Scaling Group (The Manager)
The ASG connects the Blueprint to the Front Door and enforces our scaling rules.

1. **Create ASG:**
   - Go to **Auto Scaling Groups** > **Create**.
   - Name: `web-app-ASG` | Template: `Lab-Web-App-Template`.
   - Network: Selected the exact same two Availability Zones as the ALB.
   - Load balancing: Attached to existing target group (`Lab-Web-App-TG`) and crucially turned on **ELB Health Checks**. This ensures if a server crashes, the Load Balancer reports it, and the ASG deletes it and builds a fresh one.
   - Group size: Min: 1 | Desired: 2 | Max: 3.
   
2. **The Missing Policy Problem:**
   - **The Problem:** We noticed the ASG wasn't scaling automatically. Upon checking the "Automatic scaling" tab, there were **0 Dynamic Scaling Policies**. The ASG was sitting idle.
   - **The Fix:** We clicked **Create dynamic scaling policy**, selected **Target tracking scaling** > **Average CPU utilization**, and set the Target value to **20**.

---

## Phase 6: Proving "Self-Healing" Works
Before testing load, we wanted to test if AWS would automatically fix a broken server.

1. **The Test:**
   - We went to the EC2 Instances page and manually **Terminated** one of the running servers inside the ASG.
2. **The Result:**
   - Within 60 seconds, the Auto Scaling Group realized its Desired Capacity was 2, but it only had 1 healthy server left.
   - It instantly launched a brand new replacement server to maintain balance.

---

## Phase 7: Simulating Traffic & Watching It Scale
The ultimate test of our architecture. How do we prove the CPU scaling works?

1. **The Scale Out (Traffic Spike):**
   - We connected to one of the EC2 instances using **EC2 Instance Connect**.
   - We installed Apache benchmarking tools: `sudo apt-get install apache2-utils -y`
   - We fired a massive barrage of traffic at the Load Balancer DNS:
     ```bash
     ab -n 500000 -c 1000 http://<YOUR_LOAD_BALANCER_DNS_NAME>/
     ```
   - **Result:** Within a few minutes, the CloudWatch graph showed CPU Utilization spiking to **82%**. The `AlarmHigh` tripped! The ASG yelled, "We are under heavy load!" and aggressively changed the capacity **from 1 to 3** to save the website.

2. **The Scale In (Cooldown):**
   - After the stress test finished, the CPU dropped back down to near **0%**.
   - **Result:** The ASG waited patiently for about 15 minutes to ensure the traffic spike was truly over. 
   - The `AlarmLow` tripped, shrinking the capacity **from 3 to 2**.
   - A few minutes later, seeing the CPU was still at 0%, `AlarmLow` tripped a second time, shrinking the capacity **from 2 to 1**. 
   - It stopped at 1 because our Minimum Capacity was set to 1.

**Final Result:** A fully automated, self-healing, and elastic web infrastructure!
