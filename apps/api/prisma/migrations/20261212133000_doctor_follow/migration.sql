-- CreateTable
CREATE TABLE "DoctorFollow" (
    "userId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "notifyOn" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoctorFollow_pkey" PRIMARY KEY ("userId","doctorId")
);

-- CreateIndex
CREATE INDEX "DoctorFollow_doctorId_idx" ON "DoctorFollow"("doctorId");

-- AddForeignKey
ALTER TABLE "DoctorFollow" ADD CONSTRAINT "DoctorFollow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorFollow" ADD CONSTRAINT "DoctorFollow_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
