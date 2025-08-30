// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import { 
    getAuth, 
    signOut 
} from "https://www.gstatic.com/firebasejs/9.22.1/firebase-auth.js";
import { 
    getDatabase, 
    ref, 
    onValue
} from "https://www.gstatic.com/firebasejs/9.22.1/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyAzYZMxqNmnLMGYnCyiJYPg2MbxZMt0co0",
    authDomain: "osama-91b95.firebaseapp.com",
    databaseURL: "https://osama-91b95-default-rtdb.firebaseio.com",
    projectId: "osama-91b95",
    storageBucket: "osama-91b95.appspot.com",
    messagingSenderId: "118875905722",
    appId: "1:118875905722:web:200bff1bd99db2c1caac83",
    measurementId: "G-LEM5PVPJZC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

// عناصر DOM
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const userPhone = document.getElementById('user-phone');
const userAddress = document.getElementById('user-address');
const logoutBtn = document.getElementById('logout-btn');
const adminOnlyElements = document.querySelectorAll('.admin-only');

// تحميل بيانات المستخدم
auth.onAuthStateChanged(user => {
    if (user) {
        const userRef = ref(database, 'users/' + user.uid);
        onValue(userRef, (snapshot) => {
            if (snapshot.exists()) {
                const userData = snapshot.val();
                
                // عرض بيانات المستخدم
                userName.textContent = userData.name;
                userEmail.textContent = userData.email;
                userPhone.textContent = userData.phone;
                userAddress.textContent = userData.address;
                
                // إظهار عناصر الإدارة إذا كان المستخدم مشرفاً
                if (userData.isAdmin) {
                    adminOnlyElements.forEach(el => {
                        el.style.display = 'block';
                    });
                }
            }
        });
    } else {
        // إذا لم يكن المستخدم مسجل الدخول، توجيه إلى صفحة التسجيل
        window.location.href = 'auth.html';
    }
});

// تسجيل الخروج
logoutBtn.addEventListener('click', () => {
    signOut(auth).then(() => {
        window.location.href = 'index.html';
    });
});