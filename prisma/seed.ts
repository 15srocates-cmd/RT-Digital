import {
  KategoriBerita,
  OrgType,
  PrismaClient,
  Role,
  StatusBerita,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

interface OrgSeedInput {
  type: OrgType;
  parentId: string | null;
  kode: string;
  nama: string;
  path: string;
  alamat?: string;
}

async function upsertOrgUnit(input: OrgSeedInput) {
  if (input.parentId === null) {
    const existing = await prisma.orgUnit.findFirst({
      where: { parentId: null, kode: input.kode },
    });

    if (existing) {
      return prisma.orgUnit.update({
        where: { id: existing.id },
        data: {
          type: input.type,
          nama: input.nama,
          path: input.path,
          alamat: input.alamat ?? null,
          aktif: true,
        },
      });
    }

    return prisma.orgUnit.create({
      data: {
        type: input.type,
        parentId: null,
        kode: input.kode,
        nama: input.nama,
        path: input.path,
        alamat: input.alamat ?? null,
        aktif: true,
      },
    });
  }

  return prisma.orgUnit.upsert({
    where: {
      parentId_kode: {
        parentId: input.parentId,
        kode: input.kode,
      },
    },
    update: {
      type: input.type,
      nama: input.nama,
      path: input.path,
      alamat: input.alamat ?? null,
      aktif: true,
    },
    create: {
      type: input.type,
      parentId: input.parentId,
      kode: input.kode,
      nama: input.nama,
      path: input.path,
      alamat: input.alamat ?? null,
      aktif: true,
    },
  });
}

interface UserSeedInput {
  nama: string;
  email: string;
  noHp: string;
  password: string;
  orgUnitId: string;
  role: Role;
}

async function upsertUserWithRole(input: UserSeedInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {
      nama: input.nama,
      noHp: input.noHp,
      aktif: true,
    },
    create: {
      nama: input.nama,
      email: input.email,
      noHp: input.noHp,
      passwordHash,
      aktif: true,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_orgUnitId_role: {
        userId: user.id,
        orgUnitId: input.orgUnitId,
        role: input.role,
      },
    },
    update: {
      aktif: true,
      selesai: null,
    },
    create: {
      userId: user.id,
      orgUnitId: input.orgUnitId,
      role: input.role,
      aktif: true,
    },
  });

  return user;
}

async function main() {
  console.log("Menjalankan seed RT Digital (wilayah pilot & akun demo)...");

  const kota = await upsertOrgUnit({
    type: OrgType.KOTA,
    parentId: null,
    kode: "3272",
    nama: "Kota Sukabumi",
    path: "/3272",
  });

  const kecamatan = await upsertOrgUnit({
    type: OrgType.KECAMATAN,
    parentId: kota.id,
    kode: "CIBEUREUM",
    nama: "Kecamatan Cibeureum",
    path: "/3272/CIBEUREUM",
  });

  const kelurahan = await upsertOrgUnit({
    type: OrgType.KELURAHAN,
    parentId: kecamatan.id,
    kode: "BABAKAN",
    nama: "Kelurahan Babakan",
    path: "/3272/CIBEUREUM/BABAKAN",
  });

  const rw = await upsertOrgUnit({
    type: OrgType.RW,
    parentId: kelurahan.id,
    kode: "009",
    nama: "RW 009",
    path: "/3272/CIBEUREUM/BABAKAN/009",
  });

  const rt = await upsertOrgUnit({
    type: OrgType.RT,
    parentId: rw.id,
    kode: "005",
    nama: "RT 005",
    path: "/3272/CIBEUREUM/BABAKAN/009/005",
    alamat: "RT 005/RW 009, Kel. Babakan, Kec. Cibeureum, Kota Sukabumi",
  });

  const demoUsers: UserSeedInput[] = [
    {
      nama: "Super Admin Demo",
      email: "admin@rtdigital.local",
      noHp: "081100000001",
      password: process.env.SEED_SUPER_ADMIN_PASSWORD ?? "AdminRT#2026",
      orgUnitId: kota.id,
      role: Role.SUPER_ADMIN,
    },
    {
      nama: "Ketua RT 005 Demo",
      email: "ketua.rt005@rtdigital.local",
      noHp: "081100000002",
      password: process.env.SEED_KETUA_RT_PASSWORD ?? "KetuaRT#2026",
      orgUnitId: rt.id,
      role: Role.KETUA_RT,
    },
    {
      nama: "Sekretaris RT 005 Demo",
      email: "sekretaris.rt005@rtdigital.local",
      noHp: "081100000003",
      password: process.env.SEED_SEKRETARIS_RT_PASSWORD ?? "Sekretaris#2026",
      orgUnitId: rt.id,
      role: Role.SEKRETARIS_RT,
    },
    {
      nama: "Bendahara RT 005 Demo",
      email: "bendahara.rt005@rtdigital.local",
      noHp: "081100000004",
      password: process.env.SEED_BENDAHARA_RT_PASSWORD ?? "Bendahara#2026",
      orgUnitId: rt.id,
      role: Role.BENDAHARA_RT,
    },
    {
      nama: "Warga RT 005 Demo",
      email: "warga.rt005@rtdigital.local",
      noHp: "081100000005",
      password: process.env.SEED_WARGA_PASSWORD ?? "WargaRT#2026",
      orgUnitId: rt.id,
      role: Role.WARGA,
    },
  ];

  let ketuaUserId: string | null = null;
  for (const demoUser of demoUsers) {
    const seededUser = await upsertUserWithRole(demoUser);
    if (demoUser.role === Role.KETUA_RT) {
      ketuaUserId = seededUser.id;
    }
  }

  const sampleBerita = [
    {
      judul: "Selamat Datang di Portal RT Digital RT 005/RW 009",
      ringkasan:
        "Informasi pengumuman lingkungan dan pengajuan layanan warga kini tersedia secara digital.",
      isi: "Assalamualaikum dan salam sejahtera warga RT 005/RW 009 Kelurahan Babakan.\n\nMelalui aplikasi RT Digital, warga dapat membaca pengumuman resmi RT serta mengajukan layanan surat pengantar, keterangan domisili, maupun pengaduan lingkungan langsung dari HP. Fitur data keluarga dan informasi iuran akan menyusul pada tahap berikutnya.",
      kategori: KategoriBerita.PENGUMUMAN,
    },
    {
      judul: "Jadwal Kerja Bakti Lingkungan Akhir Pekan",
      ringkasan:
        "Mari bersama membersihkan saluran air dan area jalan lingkungan RT 005 mulai pukul 07.00 WIB.",
      isi: "Diberitahukan kepada seluruh warga RT 005 bahwa kerja bakti rutin lingkungan akan dilaksanakan pada hari Minggu pukul 07.00 WIB.\n\nMohon membawa perlengkapan kebersihan masing-masing. Terima kasih atas partisipasi seluruh warga.",
      kategori: KategoriBerita.KEGIATAN,
    },
  ];

  for (const item of sampleBerita) {
    const existingBerita = await prisma.berita.findFirst({
      where: { orgUnitId: rt.id, judul: item.judul },
      select: { id: true },
    });

    if (!existingBerita) {
      await prisma.berita.create({
        data: {
          orgUnitId: rt.id,
          judul: item.judul,
          ringkasan: item.ringkasan,
          isi: item.isi,
          kategori: item.kategori,
          status: StatusBerita.TERBIT,
          dipublikasiPada: new Date(),
          penulisId: ketuaUserId,
        },
      });
    }
  }

  console.log(
    "Seed selesai: 5 OrgUnit hierarkis, 5 akun demo, dan 2 berita contoh siap digunakan."
  );
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
