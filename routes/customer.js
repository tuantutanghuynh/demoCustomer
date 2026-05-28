var express = require('express');
var router = express.Router();
const multer = require('multer');
const path = require('path');
const CustomerModel = require('../models/customer.model');

// ─── CẤU HÌNH MULTER (upload file) ───────────────────────────────────────────
// multer.diskStorage: lưu file lên ổ đĩa thay vì RAM
const storage = multer.diskStorage({
    // destination: thư mục lưu file sau khi upload
    destination: (req, file, cb) => {
        cb(null, 'public/images');
    },
    // filename: đặt tên file = "img-<timestamp>.<đuôi gốc>" → tránh trùng tên
    filename: (req, file, cb) => {
        cb(null, `img-${Date.now()}${path.extname(file.originalname)}`)
    }
});

// upload: middleware dùng cho các route cần nhận file
// limits.fileSize: giới hạn 10MB, file lớn hơn sẽ bị từ chối tự động
const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});
// ─────────────────────────────────────────────────────────────────────────────


// [GET] /customers — hiển thị danh sách tất cả khách hàng
// CustomerModel.find() không truyền điều kiện → lấy toàn bộ documents trong collection
router.get('/', async (req, res) => {
    const customers = await CustomerModel.find();
    res.render('customer/index', { customers });
});


// [GET] /customers/create — hiển thị form tạo khách hàng mới
router.get('/create', (req, res) => {
    return res.render('customer/create');
});


// [POST] /customers/create — xử lý submit form tạo khách hàng
// upload.single('image'): middleware chạy TRƯỚC handler, nhận đúng 1 file từ field "image"
//   → sau khi chạy xong, file đã lưu trên ổ đĩa, thông tin nằm ở req.file
// Tại sao khai báo middleware ở đây thay vì app.js?
//   → Chỉ route này mới cần upload, khai báo ở app.js sẽ áp dụng cho toàn bộ route (thừa, lãng phí)
router.post('/create', upload.single('image'), async (req, res) => {
    let customer = req.body;                               // dữ liệu text từ form
    const img = req.file ? req.file.filename : '';         // nếu không upload ảnh thì để rỗng
    customer['image'] = img;

    const custModel = new CustomerModel({
        email: customer.email,
        phone: customer.phone,
        fullname: customer.fullName,
        image: customer.image
    });
    await custModel.save();                                // lưu vào MongoDB

    return res.redirect('/customers');                     // quay về danh sách sau khi tạo xong
});


// [GET] /customers/edit/:id — hiển thị form chỉnh sửa khách hàng
// :id là dynamic segment → req.params.id
// findById: tìm document theo _id của MongoDB
router.get('/edit/:id', async (req, res) => {
    const customer = await CustomerModel.findById(req.params.id);
    return res.render('customer/edit', { customer });
});


// [POST] /customers/edit/:id — xử lý submit form chỉnh sửa
// Chỉ cập nhật image nếu user có upload file mới (req.file tồn tại)
// → Nếu không upload ảnh mới thì giữ nguyên ảnh cũ, không bị mất
router.post('/edit/:id', upload.single('image'), async (req, res) => {
    let customer = req.body;
    const updateData = {
        email: customer.email,
        phone: customer.phone,
        fullname: customer.fullName,
    };
    if (req.file) {
        updateData.image = req.file.filename;   // chỉ ghi đè ảnh khi có file mới
    }

    // findByIdAndUpdate: tìm theo id rồi update, không cần load document ra trước
    await CustomerModel.findByIdAndUpdate(req.params.id, updateData);
    return res.redirect('/customers');
});


// [POST] /customers/delete/:id — xoá khách hàng theo id
// Dùng POST thay vì DELETE vì HTML form chỉ hỗ trợ GET và POST
router.post('/delete/:id', async (req, res) => {
    await CustomerModel.findByIdAndDelete(req.params.id);
    return res.redirect('/customers');
});


// [GET] /customers/search?keyword=xxx — tìm kiếm khách hàng theo tên
// req.query.keyword: lấy giá trị từ query string (?keyword=...)
// RegExp(keyword, 'i'): tìm kiếm không phân biệt hoa thường (case-insensitive)
//   VD: keyword="john" sẽ khớp "John", "JOHN", "john doe"
router.get('/search', async (req, res) => {
    const keyword = req.query.keyword;
    var customers = await CustomerModel.find({
        'fullname': new RegExp(keyword, 'i')
    });
    return res.render('customer/index', { customers });
});

module.exports = router;
