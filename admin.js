// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import { 
    getAuth 
} from "https://www.gstatic.com/firebasejs/9.22.1/firebase-auth.js";
import { 
    getDatabase, 
    ref, 
    onValue, 
    update,
    serverTimestamp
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
const ordersContainer = document.getElementById('orders-container');
const orderDetailContent = document.getElementById('order-detail-content');
const approveOrderBtn = document.getElementById('approve-order-btn');
const rejectOrderBtn = document.getElementById('reject-order-btn');
const chatWithBuyerBtn = document.getElementById('chat-with-buyer-btn');
const chatWithSellerBtn = document.getElementById('chat-with-seller-btn');
const closeOrderDetailBtn = document.getElementById('close-order-detail');
const filterBtns = document.querySelectorAll('.filter-btn');

// متغيرات النظام
let currentOrders = [];
let currentOrder = null;
let ordersListener = null;

// التحقق من تسجيل الدخول والصلاحية
auth.onAuthStateChanged(user => {
    if (user) {
        // تحميل بيانات المستخدم الحالي
        const userRef = ref(database, 'users/' + user.uid);
        onValue(userRef, (snapshot) => {
            if (snapshot.exists()) {
                const userData = snapshot.val();
                
                // التحقق من أن المستخدم مشرف
                if (!userData.isAdmin) {
                    alert('عفواً، هذه الصفحة للإدارة فقط');
                    window.location.href = 'profile.html';
                    return;
                }
                
                // تحميل الطلبات
                loadOrders();
            }
        }, { onlyOnce: true });
    } else {
        window.location.href = 'auth.html';
    }
});

// تحميل الطلبات للإدارة
function loadOrders(filter = 'all') {
    const ordersRef = ref(database, 'orders');
    
    // إزالة المستمع السابق إذا كان موجوداً
    if (ordersListener) {
        ordersListener();
    }
    
    ordersListener = onValue(ordersRef, (snapshot) => {
        ordersContainer.innerHTML = '';
        currentOrders = [];
        
        if (snapshot.exists()) {
            const orders = snapshot.val();
            const postsMap = new Map(); // تجميع الطلبات حسب المنشور
            
            // تحويل الطلبات إلى مصفوفة وتجميعها حسب المنشور
            Object.keys(orders).forEach(orderId => {
                const order = {
                    id: orderId,
                    ...orders[orderId]
                };
                
                // تطبيق الفلتر
                if (filter === 'all' || order.status === filter) {
                    if (!postsMap.has(order.postId)) {
                        postsMap.set(order.postId, {
                            postId: order.postId,
                            postTitle: order.postTitle,
                            postPrice: order.postPrice,
                            postImage: order.postImage,
                            orders: [],
                            createdAt: order.createdAt
                        });
                    }
                    
                    const postData = postsMap.get(order.postId);
                    postData.orders.push(order);
                    
                    // تحديث الوقت لأحدث طلب
                    if (!postData.createdAt || order.createdAt > postData.createdAt) {
                        postData.createdAt = order.createdAt;
                    }
                }
            });
            
            // تحويل Map إلى مصفوفة وترتيبها حسب الأحدث
            const postsArray = Array.from(postsMap.values());
            postsArray.sort((a, b) => b.createdAt - a.createdAt);
            
            // عرض الطلبات المجمعة
            if (postsArray.length > 0) {
                postsArray.forEach(postData => {
                    createPostOrderItem(postData);
                });
            } else {
                ordersContainer.innerHTML = '<p class="no-orders">لا توجد طلبات</p>';
            }
        } else {
            ordersContainer.innerHTML = '<p class="no-orders">لا توجد طلبات</p>';
        }
    });
}

// إنشاء عنصر طلب مجمع حسب المنشور
function createPostOrderItem(postData) {
    const orderElement = document.createElement('div');
    orderElement.className = 'order-item';
    orderElement.dataset.postId = postData.postId;
    
    // حساب عدد الطلبات والحالات
    const pendingCount = postData.orders.filter(o => o.status === 'pending').length;
    const approvedCount = postData.orders.filter(o => o.status === 'approved').length;
    const rejectedCount = postData.orders.filter(o => o.status === 'rejected').length;
    
    orderElement.innerHTML = `
        <div class="order-header">
            <h3 class="order-title">${postData.postTitle}</h3>
            <span class="order-count">${postData.orders.length} طلب</span>
        </div>
        <div class="order-meta">
            <span class="order-price">${postData.postPrice}</span>
            <div class="order-statuses">
                ${pendingCount > 0 ? `<span class="status-badge status-pending">${pendingCount}</span>` : ''}
                ${approvedCount > 0 ? `<span class="status-badge status-approved">${approvedCount}</span>` : ''}
                ${rejectedCount > 0 ? `<span class="status-badge status-rejected">${rejectedCount}</span>` : ''}
            </div>
        </div>
    `;
    
    orderElement.addEventListener('click', () => {
        showPostOrders(postData);
    });
    
    ordersContainer.appendChild(orderElement);
}

// عرض طلبات منشور معين
function showPostOrders(postData) {
    // حفظ طلبات المنشور الحالي
    window.currentPostOrders = postData;
    
    // إنشاء محتوى عرض الطلبات
    ordersContainer.innerHTML = '';
    
    // إضافة زر العودة
    const backButton = document.createElement('button');
    backButton.className = 'btn back-btn';
    backButton.innerHTML = '<i class="fas fa-arrow-right"></i> العودة';
    backButton.addEventListener('click', () => {
        loadOrders(document.querySelector('.filter-btn.active').dataset.filter);
    });
    ordersContainer.appendChild(backButton);
    
    // عرض عنوان المنشور
    const postHeader = document.createElement('div');
    postHeader.className = 'post-orders-header';
    postHeader.innerHTML = `
        <h3>طلبات المنشور: ${postData.postTitle}</h3>
        <p>إجمالي الطلبات: ${postData.orders.length}</p>
    `;
    ordersContainer.appendChild(postHeader);
    
    // عرض الطلبات الفردية
    if (postData.orders.length > 0) {
        // ترتيب الطلبات حسب الأحدث
        postData.orders.sort((a, b) => b.createdAt - a.createdAt);
        
        postData.orders.forEach(order => {
            createIndividualOrderItem(order);
        });
    } else {
        ordersContainer.innerHTML += '<p class="no-orders">لا توجد طلبات لهذا المنشور</p>';
    }
}

// إنشاء عنصر طلب فردي
function createIndividualOrderItem(order) {
    const orderElement = document.createElement('div');
    orderElement.className = 'order-item individual-order';
    orderElement.dataset.orderId = order.id;
    
    // تنسيق حالة الطلب
    let statusClass = 'status-pending';
    let statusText = 'قيد الانتظار';
    
    if (order.status === 'approved') {
        statusClass = 'status-approved';
        statusText = 'مقبول';
    } else if (order.status === 'rejected') {
        statusClass = 'status-rejected';
        statusText = 'مرفوض';
    }
    
    orderElement.innerHTML = `
        <div class="order-header">
            <h3 class="order-title">طلب من مستخدم</h3>
            <span class="order-status ${statusClass}">${statusText}</span>
        </div>
        <div class="order-meta">
            <span class="order-date">${formatDate(order.createdAt)}</span>
        </div>
    `;
    
    orderElement.addEventListener('click', () => {
        showOrderDetail(order);
    });
    
    ordersContainer.appendChild(orderElement);
}

// عرض تفاصيل الطلب
async function showOrderDetail(order) {
    currentOrder = order;
    
    // جلب بيانات المشتري والبائع
    const buyerRef = ref(database, 'users/' + order.buyerId);
    const sellerRef = ref(database, 'users/' + order.sellerId);
    
    const [buyerSnapshot, sellerSnapshot] = await Promise.all([
        new Promise(resolve => onValue(buyerRef, resolve, { onlyOnce: true })),
        new Promise(resolve => onValue(sellerRef, resolve, { onlyOnce: true }))
    ]);
    
    const buyerData = buyerSnapshot.exists() ? buyerSnapshot.val() : { name: 'غير معروف', phone: 'غير معروف' };
    const sellerData = sellerSnapshot.exists() ? sellerSnapshot.val() : { name: 'غير معروف', phone: 'غير معروف' };
    
    // تنسيق حالة الطلب
    let statusClass = 'status-pending';
    let statusText = 'قيد الانتظار';
    
    if (order.status === 'approved') {
        statusClass = 'status-approved';
        statusText = 'مقبول';
    } else if (order.status === 'rejected') {
        statusClass = 'status-rejected';
        statusText = 'مرفوض';
    }
    
    // إنشاء محتوى تفاصيل الطلب
    orderDetailContent.innerHTML = `
        <div class="order-detail-section">
            <h3>معلومات الطلب</h3>
            <div class="order-detail-item">
                <span class="order-detail-label">المنتج:</span>
                <span class="order-detail-value">${order.postTitle}</span>
            </div>
            <div class="order-detail-item">
                <span class="order-detail-label">السعر:</span>
                <span class="order-detail-value">${order.postPrice}</span>
            </div>
            <div class="order-detail-item">
                <span class="order-detail-label">الحالة:</span>
                <span class="order-detail-value ${statusClass}">${statusText}</span>
            </div>
            <div class="order-detail-item">
                <span class="order-detail-label">تاريخ الطلب:</span>
                <span class="order-detail-value">${formatDate(order.createdAt)}</span>
            </div>
        </div>
        
        <div class="order-detail-section">
            <h3>معلومات المشتري</h3>
            <div class="order-detail-item">
                <span class="order-detail-label">الاسم:</span>
                <span class="order-detail-value">${buyerData.name}</span>
            </div>
            <div class="order-detail-item">
                <span class="order-detail-label">الهاتف:</span>
                <span class="order-detail-value">${buyerData.phone}</span>
            </div>
        </div>
        
        <div class="order-detail-section">
            <h3>معلومات البائع</h3>
            <div class="order-detail-item">
                <span class="order-detail-label">الاسم:</span>
                <span class="order-detail-value">${sellerData.name}</span>
            </div>
            <div class="order-detail-item">
                <span class="order-detail-label">الهاتف:</span>
                <span class="order-detail-value">${sellerData.phone}</span>
            </div>
        </div>
    `;
    
    // إظهار/إخفاء أزرار الحالة حسب الحالة الحالية
    if (order.status === 'pending') {
        approveOrderBtn.style.display = 'block';
        rejectOrderBtn.style.display = 'block';
    } else {
        approveOrderBtn.style.display = 'none';
        rejectOrderBtn.style.display = 'none';
    }
    
    // إظهار صفحة تفاصيل الطلب
    document.getElementById('order-detail-page').classList.remove('hidden');
}

// قبول الطلب
approveOrderBtn.addEventListener('click', async () => {
    if (!currentOrder) return;
    
    try {
        await update(ref(database, 'orders/' + currentOrder.id), {
            status: 'approved'
        });
        alert('تم قبول الطلب بنجاح');
        document.getElementById('order-detail-page').classList.add('hidden');
        loadOrders();
    } catch (error) {
        console.error('Error approving order: ', error);
        alert('حدث خطأ أثناء قبول الطلب');
    }
});

// رفض الطلب
rejectOrderBtn.addEventListener('click', async () => {
    if (!currentOrder) return;
    
    try {
        await update(ref(database, 'orders/' + currentOrder.id), {
            status: 'rejected'
        });
        alert('تم رفض الطلب بنجاح');
        document.getElementById('order-detail-page').classList.add('hidden');
        loadOrders();
    } catch (error) {
        console.error('Error rejecting order: ', error);
        alert('حدث خطأ أثناء رفض الطلب');
    }
});

// التحدث مع المشتري
chatWithBuyerBtn.addEventListener('click', () => {
    if (!currentOrder) return;
    
    // حفظ بيانات المشتري في localStorage للوصول إليها في صفحة الرسائل
    localStorage.setItem('chatWithUser', JSON.stringify({
        id: currentOrder.buyerId,
        name: 'المشتري'
    }));
    
    // الانتقال إلى صفحة الرسائل
    window.location.href = 'messages.html';
});

// التحدث مع البائع
chatWithSellerBtn.addEventListener('click', () => {
    if (!currentOrder) return;
    
    // حفظ بيانات البائع في localStorage للوصول إليها في صفحة الرسائل
    localStorage.setItem('chatWithUser', JSON.stringify({
        id: currentOrder.sellerId,
        name: 'البائع'
    }));
    
    // الانتقال إلى صفحة الرسائل
    window.location.href = 'messages.html';
});

// إغلاق تفاصيل الطلب
closeOrderDetailBtn.addEventListener('click', () => {
    document.getElementById('order-detail-page').classList.add('hidden');
});

// فلاتر الطلبات
filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loadOrders(btn.dataset.filter);
    });
});

// دالة مساعدة لتنسيق التاريخ
function formatDate(timestamp) {
    if (!timestamp) return 'غير معروف';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
        return 'اليوم ' + date.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit'
        });
    } else if (diffDays === 1) {
        return 'أمس ' + date.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit'
        });
    } else if (diffDays < 7) {
        const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        return days[date.getDay()] + ' ' + date.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit'
        });
    } else {
        return date.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
}