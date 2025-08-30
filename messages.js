// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import { 
    getAuth 
} from "https://www.gstatic.com/firebasejs/9.22.1/firebase-auth.js";
import { 
    getDatabase, 
    ref, 
    push, 
    onValue, 
    serverTimestamp,
    update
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
const usersList = document.getElementById('users-list');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');
const sendMessageBtn = document.getElementById('send-message-btn');
const currentChatUser = document.getElementById('current-chat-user');

// متغيرات نظام الرسائل
let activeUserId = null;
let userMessages = {};
let userUnreadCounts = {};
let userLastMessageTime = {};
let currentUserData = null;
let messagesListener = null;
let adminUsers = [];

// التحقق من تسجيل الدخول
auth.onAuthStateChanged(user => {
    if (user) {
        // تحميل بيانات المستخدم الحالي
        const userRef = ref(database, 'users/' + user.uid);
        onValue(userRef, (snapshot) => {
            if (snapshot.exists()) {
                currentUserData = snapshot.val();
                currentUserData.uid = user.uid;
                
                // تحميل المشرفين
                loadAdminUsers();
                
                // تحميل الرسائل
                loadMessages();
            }
        }, { onlyOnce: true });
    } else {
        window.location.href = 'auth.html';
    }
});

// تحميل المشرفين
function loadAdminUsers() {
    const usersRef = ref(database, 'users');
    onValue(usersRef, (snapshot) => {
        adminUsers = [];
        
        if (snapshot.exists()) {
            const users = snapshot.val();
            
            // البحث عن المشرفين فقط
            Object.keys(users).forEach(userId => {
                if (users[userId].isAdmin) {
                    adminUsers.push({
                        id: userId,
                        ...users[userId]
                    });
                }
            });
        }
    });
}

// تحميل الرسائل والمستخدمين
function loadMessages() {
    const user = auth.currentUser;
    if (!user) return;
    
    // التحقق من صلاحية المستخدم
    const isAdmin = currentUserData.isAdmin || false;
    
    // إظهار رسالة تحميل
    usersList.innerHTML = '<p class="no-users">جاري تحميل المحادثات...</p>';
    
    if (isAdmin) {
        // إذا كان مشرفاً، تحميل جميع المستخدمين الذين تواصلوا معهم
        loadAllUsersForAdmin(user.uid);
    } else {
        // إذا كان مستخدم عادي، تحميل الإدارة فقط
        loadAdminUsersForMessages(user.uid);
    }
}

// تحميل جميع المستخدمين الذين تواصلوا مع الإدارة (للمشرفين)
function loadAllUsersForAdmin(currentUserId) {
    const messagesRef = ref(database, 'messages');
    onValue(messagesRef, (snapshot) => {
        usersList.innerHTML = '';
        userMessages = {};
        userUnreadCounts = {};
        userLastMessageTime = {};
        
        if (snapshot.exists()) {
            const messages = snapshot.val();
            const usersMap = new Map(); // استخدام Map لمنع التكرار
            
            // تجميع الرسائل وتحديد المستخدمين
            Object.keys(messages).forEach(messageId => {
                const message = messages[messageId];
                
                // تجاهل الرسائل التي ليس للمشرف علاقة بها
                if (message.senderId !== currentUserId && message.receiverId !== currentUserId) {
                    return;
                }
                
                // تحديد المستخدم الآخر في المحادثة
                const otherUserId = message.senderId === currentUserId ? 
                    message.receiverId : message.senderId;
                
                if (!usersMap.has(otherUserId)) {
                    usersMap.set(otherUserId, {
                        id: otherUserId,
                        messages: [],
                        unreadCount: 0,
                        lastMessageTime: 0
                    });
                }
                
                const userData = usersMap.get(otherUserId);
                userData.messages.push({
                    id: messageId,
                    ...message
                });
                
                // حساب الرسائل غير المقروءة
                if (message.receiverId === currentUserId && !message.isRead) {
                    userData.unreadCount++;
                }
                
                // تحديث وقت آخر رسالة
                if (!userData.lastMessageTime || message.timestamp > userData.lastMessageTime) {
                    userData.lastMessageTime = message.timestamp;
                }
            });
            
            // تحويل Map إلى مصفوفة وترتيبها حسب آخر رسالة
            const usersArray = Array.from(usersMap.values());
            usersArray.sort((a, b) => b.lastMessageTime - a.lastMessageTime);
            
            if (usersArray.length > 0) {
                // تحميل معلومات المستخدمين
                loadUsersInfo(usersArray, currentUserId);
            } else {
                usersList.innerHTML = '<p class="no-users">لا توجد محادثات بعد</p>';
            }
        } else {
            usersList.innerHTML = '<p class="no-users">لا توجد محادثات بعد</p>';
        }
    });
}

// تحميل معلومات المستخدمين للمشرف
function loadUsersInfo(usersArray, currentUserId) {
    const usersRef = ref(database, 'users');
    onValue(usersRef, (snapshot) => {
        if (snapshot.exists()) {
            const allUsers = snapshot.val();
            const usersToShow = [];
            
            // إضافة معلومات كل مستخدم
            usersArray.forEach(userData => {
                if (allUsers[userData.id] && userData.id !== currentUserId) {
                    usersToShow.push({
                        ...userData,
                        ...allUsers[userData.id]
                    });
                    
                    // تخزين الرسائل في الذاكرة
                    userMessages[userData.id] = userData.messages;
                    userUnreadCounts[userData.id] = userData.unreadCount;
                    userLastMessageTime[userData.id] = userData.lastMessageTime;
                }
            });
            
            // عرض قائمة المستخدمين
            displayUsersList(usersToShow, currentUserId);
        }
    }, { onlyOnce: true });
}

// تحميل الإدارة فقط للمستخدم العادي
function loadAdminUsersForMessages(currentUserId) {
    usersList.innerHTML = '';
    
    if (adminUsers.length > 0) {
        // تحميل رسائل الإدارة فقط
        loadUserMessages(adminUsers, currentUserId);
    } else {
        usersList.innerHTML = '<p class="no-users">لا توجد إدارة متاحة حالياً</p>';
    }
}

// تحميل رسائل المستخدمين
function loadUserMessages(users, currentUserId) {
    // إزالة المستمع السابق إذا كان موجوداً
    if (messagesListener) {
        messagesListener();
    }
    
    const messagesRef = ref(database, 'messages');
    messagesListener = onValue(messagesRef, (snapshot) => {
        userMessages = {};
        userUnreadCounts = {};
        
        if (snapshot.exists()) {
            const messages = snapshot.val();
            
            // تجميع الرسائل حسب المستخدم
            Object.keys(messages).forEach(messageId => {
                const message = messages[messageId];
                
                // تجاهل الرسائل التي ليس للمستخدم علاقة بها
                if (message.senderId !== currentUserId && message.receiverId !== currentUserId) {
                    return;
                }
                
                // تحديد المستخدم الآخر في المحادثة
                const otherUserId = message.senderId === currentUserId ? 
                    message.receiverId : message.senderId;
                
                if (!userMessages[otherUserId]) {
                    userMessages[otherUserId] = [];
                }
                
                userMessages[otherUserId].push({
                    id: messageId,
                    ...message
                });
                
                // حساب الرسائل غير المقروءة
                if (message.receiverId === currentUserId && !message.isRead) {
                    userUnreadCounts[otherUserId] = (userUnreadCounts[otherUserId] || 0) + 1;
                }
                
                // تحديث وقت آخر رسالة
                if (!userLastMessageTime[otherUserId] || message.timestamp > userLastMessageTime[otherUserId]) {
                    userLastMessageTime[otherUserId] = message.timestamp;
                }
            });
        }
        
        // عرض قائمة المستخدمين
        displayUsersList(users, currentUserId);
        
        // إذا كانت هناك محادثة نشطة، قم بتحديث الرسائل
        if (activeUserId) {
            displayMessages(activeUserId);
        }
    });
}

// عرض قائمة المستخدمين
function displayUsersList(users, currentUserId) {
    usersList.innerHTML = '';
    
    if (users.length === 0) {
        usersList.innerHTML = '<p class="no-users">لا يوجد مستخدمين آخرين</p>';
        return;
    }
    
    // ترتيب المستخدمين حسب آخر رسالة
    users.sort((a, b) => {
        const timeA = userLastMessageTime[a.id] || 0;
        const timeB = userLastMessageTime[b.id] || 0;
        return timeB - timeA;
    });
    
    users.forEach(userData => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        if (userUnreadCounts[userData.id] > 0) {
            userItem.classList.add('unread');
        }
        userItem.dataset.userId = userData.id;
        
        const lastMessage = userMessages[userData.id] ? 
            userMessages[userData.id][userMessages[userData.id].length - 1] : null;
        
        const lastMessageText = lastMessage ? 
            (lastMessage.content.length > 30 ? 
                lastMessage.content.substring(0, 30) + '...' : 
                lastMessage.content) : 
            'لا توجد رسائل';
        
        const unreadCount = userUnreadCounts[userData.id] || 0;
        
        userItem.innerHTML = `
            <div class="user-avatar">
                <i class="fas fa-user"></i>
            </div>
            <div class="user-info">
                <div class="user-name">${userData.name}</div>
                <div class="user-status">${lastMessageText}</div>
            </div>
            ${unreadCount > 0 ? `<div class="unread-badge">${unreadCount}</div>` : ''}
        `;
        
        userItem.addEventListener('click', () => {
            openChat(userData);
        });
        
        usersList.appendChild(userItem);
    });
}

// فتح محادثة مع مستخدم
function openChat(userData) {
    activeUserId = userData.id;
    
    // التحقق من صلاحية المستخدم الحالي
    const user = auth.currentUser;
    if (user && currentUserData) {
        // عرض مؤشر الصلاحية
        displayAdminIndicator(currentUserData.isAdmin || false);
    }
    
    // تحديث واجهة المحادثة
    currentChatUser.textContent = userData.name;
    
    // تفعيل مربع الكتابة
    messageInput.disabled = false;
    sendMessageBtn.disabled = false;
    
    // عرض الرسائل
    displayMessages(userData.id);
    
    // وضع علامة على الرسائل كمقروءة
    markMessagesAsRead(userData.id);
    
    // إزالة التحديد من جميع المستخدمين وإضافته للمستخدم الحالي
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
    });
    const activeUserItem = document.querySelector(`.user-item[data-user-id="${userData.id}"]`);
    if (activeUserItem) {
        activeUserItem.classList.add('active');
    }
}

// عرض الرسائل في المحادثة
function displayMessages(userId) {
    messagesContainer.innerHTML = '';
    
    if (!userMessages[userId] || userMessages[userId].length === 0) {
        messagesContainer.innerHTML = '<div class="no-chat-selected"><p>لا توجد رسائل بعد</p></div>';
        return;
    }
    
    // ترتيب الرسائل حسب الوقت
    const sortedMessages = userMessages[userId].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    
    sortedMessages.forEach(message => {
        addMessageToChat(message, userId);
    });
    
    // التمرير إلى أحدث رسالة
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// إضافة رسالة إلى الدردشة
function addMessageToChat(message, userId) {
    const messageElement = document.createElement('div');
    
    // تحديد إذا كانت الرسالة مرسلة أو مستلمة
    const isSent = message.senderId === (currentUserData ? currentUserData.uid : null);
    messageElement.className = `message ${isSent ? 'sent' : 'received'}`;
    
    const date = message.timestamp ? new Date(message.timestamp) : new Date();
    const timeString = date.toLocaleTimeString('ar-EG', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    messageElement.innerHTML = `
        <div class="message-content">${message.content}</div>
        <div class="message-time">${timeString}</div>
    `;
    
    messagesContainer.appendChild(messageElement);
}

// وضع علامة على الرسائل كمقروءة
function markMessagesAsRead(userId) {
    const user = auth.currentUser;
    if (!user) return;
    
    if (userMessages[userId]) {
        userMessages[userId].forEach(message => {
            if (message.receiverId === user.uid && !message.isRead) {
                update(ref(database, 'messages/' + message.id), {
                    isRead: true
                }).then(() => {
                    // تحديث العداد بعد وضع علامة مقروء
                    userUnreadCounts[userId] = (userUnreadCounts[userId] || 1) - 1;
                    if (userUnreadCounts[userId] <= 0) {
                        userUnreadCounts[userId] = 0;
                        const badge = document.querySelector(`.user-item[data-user-id="${userId}"] .unread-badge`);
                        if (badge) {
                            badge.remove();
                        }
                    }
                });
            }
        });
    }
}

// إرسال رسالة مع التحقق من الصلاحية
sendMessageBtn.addEventListener('click', () => {
    const message = messageInput.value.trim();
    if (!message || !activeUserId) return;
    
    const user = auth.currentUser;
    if (!user) return;
    
    // التحقق من أن المستخدم يرسل للإدارة فقط (إذا لم يكن مشرفاً)
    if (!currentUserData.isAdmin) {
        const isReceivingAdmin = adminUsers.some(admin => admin.id === activeUserId);
        if (!isReceivingAdmin) {
            alert('يمكنك التواصل مع الإدارة فقط');
            return;
        }
    }
    
    sendMessageToUser(message, user, activeUserId);
});

// دالة منفصلة لإرسال الرسالة
function sendMessageToUser(message, user, receiverId) {
    const newMessage = {
        senderId: user.uid,
        receiverId: receiverId,
        content: message,
        timestamp: serverTimestamp(),
        isRead: false
    };
    
    push(ref(database, 'messages'), newMessage)
        .then(() => {
            messageInput.value = '';
            
            // إضافة الرسالة فوراً إلى الواجهة
            if (activeUserId === receiverId) {
                addMessageToChat({
                    ...newMessage,
                    timestamp: Date.now()
                }, receiverId);
                
                // التمرير إلى الأسفل لعرض الرسالة الجديدة
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
            
            // تحديث وقت آخر رسالة
            userLastMessageTime[receiverId] = Date.now();
            
            // إعادة تحميل قائمة المستخدمين للمشرفين
            if (currentUserData.isAdmin) {
                loadAllUsersForAdmin(user.uid);
            } else {
                sortUsersList();
            }
        })
        .catch(error => {
            alert('حدث خطأ أثناء إرسال الرسالة: ' + error.message);
        });
}

// ترتيب قائمة المستخدمين
function sortUsersList() {
    const userItems = Array.from(usersList.querySelectorAll('.user-item'));
    
    userItems.sort((a, b) => {
        const userIdA = a.dataset.userId;
        const userIdB = b.dataset.userId;
        const timeA = userLastMessageTime[userIdA] || 0;
        const timeB = userLastMessageTime[userIdB] || 0;
        return timeB - timeA;
    });
    
    // إعادة إضافة العناصر بالترتيب الجديد
    userItems.forEach(item => {
        usersList.appendChild(item);
    });
}

// عرض مؤشر الصلاحية في واجهة الرسائل
function displayAdminIndicator(isAdmin) {
    const chatHeader = document.getElementById('chat-header');
    
    if (isAdmin) {
        if (!document.getElementById('admin-badge')) {
            const adminBadge = document.createElement('span');
            adminBadge.id = 'admin-badge';
            adminBadge.className = 'admin-badge';
            adminBadge.innerHTML = '<i class="fas fa-crown"></i> مشرف';
            adminBadge.style.marginRight = '10px';
            adminBadge.style.background = 'var(--warning-color)';
            adminBadge.style.color = 'white';
            adminBadge.style.padding = '5px 10px';
            adminBadge.style.borderRadius = '15px';
            adminBadge.style.fontSize = '0.8rem';
            
            chatHeader.insertBefore(adminBadge, currentChatUser);
        }
    } else {
        const adminBadge = document.getElementById('admin-badge');
        if (adminBadge) {
            adminBadge.remove();
        }
    }
}