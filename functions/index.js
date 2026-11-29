const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();

exports.createBooking = onCall(async (request) => {
  const { name, phone, service, date, time } = request.data || {};

  if (
    typeof name !== "string" ||
    typeof phone !== "string" ||
    typeof service !== "string" ||
    typeof date !== "string" ||
    typeof time !== "string"
  ) {
    throw new HttpsError("invalid-argument", "بيانات الحجز غير مكتملة");
  }

  const cleanName = name.trim();
  const cleanPhone = phone.replace(/\s/g, "");

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new HttpsError("invalid-argument", "الاسم غير صحيح");
  }

  if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
    throw new HttpsError("invalid-argument", "رقم الهاتف غير صحيح");
  }

  if (!["حلاقة شعر", "حلاقة ذقن", "شعر وذقن"].includes(service)) {
    throw new HttpsError("invalid-argument", "الخدمة غير صحيحة");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new HttpsError("invalid-argument", "التاريخ غير صحيح");
  }

  if (!/^([01]\d|2[0-3]):(00|30)$/.test(time) &&
      !["00:00", "00:30", "01:00", "01:30", "02:00"].includes(time)) {
    throw new HttpsError("invalid-argument", "الموعد غير صحيح");
  }

  const bookingId = `${date}_${time.replace(":", "-")}`;
  const bookingRef = db.collection("bookings").doc(bookingId);

  try {
    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(bookingRef);

      if (existing.exists) {
        throw new HttpsError("already-exists", "الموعد محجوز بالفعل");
      }

      transaction.create(bookingRef, {
        name: cleanName,
        phone: cleanPhone,
        service,
        date,
        time,
        status: "pending",
        createdAt: new Date()
      });
    });

    return { success: true, message: "تم استلام طلب الحجز" };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", "تعذر تسجيل الحجز");
  }
});
