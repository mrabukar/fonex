-- CreateTable
CREATE TABLE "delivery_region" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "feeCents" INTEGER,

    CONSTRAINT "delivery_region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_district" (
    "id" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "feeCents" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "delivery_district_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "delivery_district_regionId_idx" ON "delivery_district"("regionId");

-- AddForeignKey
ALTER TABLE "delivery_district" ADD CONSTRAINT "delivery_district_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "delivery_region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules Prisma can't describe in the schema.
CREATE UNIQUE INDEX "delivery_region_name_lower_key" ON "delivery_region"(lower("name"));
CREATE UNIQUE INDEX "delivery_district_name_lower_key" ON "delivery_district"("regionId", lower("name"));
ALTER TABLE "delivery_region" ADD CONSTRAINT "delivery_region_fee_check" CHECK ("feeCents" >= 0);
ALTER TABLE "delivery_district" ADD CONSTRAINT "delivery_district_fee_check" CHECK ("feeCents" >= 0);


-- Somalia's 18 regions and 93 districts, all switched off and without a fee.
-- From the UN list reviewed on 30 September 2026 (OCHA, data.humdata.org/dataset/cod-ab-som, CC BY-IGO),
-- plus Garasbaaley, Darusalaam and Gubadley, added to Mogadishu in May 2024.
INSERT INTO "delivery_region" ("id", "name") VALUES
  ('awdal', 'Awdal'),
  ('woqooyi-galbeed', 'Woqooyi Galbeed'),
  ('togdheer', 'Togdheer'),
  ('sool', 'Sool'),
  ('sanaag', 'Sanaag'),
  ('bari', 'Bari'),
  ('nugaal', 'Nugaal'),
  ('mudug', 'Mudug'),
  ('galgaduud', 'Galgaduud'),
  ('hiiraan', 'Hiiraan'),
  ('middle-shabelle', 'Middle Shabelle'),
  ('banaadir', 'Banaadir (Mogadishu)'),
  ('lower-shabelle', 'Lower Shabelle'),
  ('bay', 'Bay'),
  ('bakool', 'Bakool'),
  ('gedo', 'Gedo'),
  ('middle-juba', 'Middle Juba'),
  ('lower-juba', 'Lower Juba');

INSERT INTO "delivery_district" ("id", "regionId", "name") VALUES
  ('awdal-borama', 'awdal', 'Borama'),
  ('awdal-baki', 'awdal', 'Baki'),
  ('awdal-lughaye', 'awdal', 'Lughaye'),
  ('awdal-zeylac', 'awdal', 'Zeylac'),
  ('woqooyi-galbeed-hargeysa', 'woqooyi-galbeed', 'Hargeysa'),
  ('woqooyi-galbeed-berbera', 'woqooyi-galbeed', 'Berbera'),
  ('woqooyi-galbeed-gebiley', 'woqooyi-galbeed', 'Gebiley'),
  ('togdheer-burco', 'togdheer', 'Burco'),
  ('togdheer-buuhoodle', 'togdheer', 'Buuhoodle'),
  ('togdheer-owdweyne', 'togdheer', 'Owdweyne'),
  ('togdheer-sheikh', 'togdheer', 'Sheikh'),
  ('sool-laascaanood', 'sool', 'Laascaanood'),
  ('sool-caynabo', 'sool', 'Caynabo'),
  ('sool-taleex', 'sool', 'Taleex'),
  ('sool-xudun', 'sool', 'Xudun'),
  ('sanaag-ceerigaabo', 'sanaag', 'Ceerigaabo'),
  ('sanaag-ceel-afweyn', 'sanaag', 'Ceel Afweyn'),
  ('sanaag-laasqoray', 'sanaag', 'Laasqoray'),
  ('bari-boosaaso', 'bari', 'Boosaaso'),
  ('bari-bandarbeyla', 'bari', 'Bandarbeyla'),
  ('bari-caluula', 'bari', 'Caluula'),
  ('bari-iskushuban', 'bari', 'Iskushuban'),
  ('bari-qandala', 'bari', 'Qandala'),
  ('bari-qardho', 'bari', 'Qardho'),
  ('nugaal-garoowe', 'nugaal', 'Garoowe'),
  ('nugaal-burtinle', 'nugaal', 'Burtinle'),
  ('nugaal-eyl', 'nugaal', 'Eyl'),
  ('mudug-gaalkacyo', 'mudug', 'Gaalkacyo'),
  ('mudug-galdogob', 'mudug', 'Galdogob'),
  ('mudug-hobyo', 'mudug', 'Hobyo'),
  ('mudug-jariiban', 'mudug', 'Jariiban'),
  ('mudug-xarardheere', 'mudug', 'Xarardheere'),
  ('galgaduud-dhuusamarreeb', 'galgaduud', 'Dhuusamarreeb'),
  ('galgaduud-cabudwaaq', 'galgaduud', 'Cabudwaaq'),
  ('galgaduud-cadaado', 'galgaduud', 'Cadaado'),
  ('galgaduud-ceelbuur', 'galgaduud', 'Ceelbuur'),
  ('galgaduud-ceeldheer', 'galgaduud', 'Ceeldheer'),
  ('hiiraan-beledweyne', 'hiiraan', 'Beledweyne'),
  ('hiiraan-buuloburte', 'hiiraan', 'Buuloburte'),
  ('hiiraan-jalalaqsi', 'hiiraan', 'Jalalaqsi'),
  ('middle-shabelle-jowhar', 'middle-shabelle', 'Jowhar'),
  ('middle-shabelle-aadan-yabaal', 'middle-shabelle', 'Aadan Yabaal'),
  ('middle-shabelle-balcad', 'middle-shabelle', 'Balcad'),
  ('middle-shabelle-cadale', 'middle-shabelle', 'Cadale'),
  ('banaadir-boondheere', 'banaadir', 'Boondheere'),
  ('banaadir-cabdicasiis', 'banaadir', 'Cabdicasiis'),
  ('banaadir-dayniile', 'banaadir', 'Dayniile'),
  ('banaadir-dharkenley', 'banaadir', 'Dharkenley'),
  ('banaadir-xamar-jajab', 'banaadir', 'Xamar Jajab'),
  ('banaadir-xamar-weyne', 'banaadir', 'Xamar Weyne'),
  ('banaadir-howlwadaag', 'banaadir', 'Howlwadaag'),
  ('banaadir-heliwaa', 'banaadir', 'Heliwaa'),
  ('banaadir-hodan', 'banaadir', 'Hodan'),
  ('banaadir-kaxda', 'banaadir', 'Kaxda'),
  ('banaadir-kaaraan', 'banaadir', 'Kaaraan'),
  ('banaadir-shangaani', 'banaadir', 'Shangaani'),
  ('banaadir-shibis', 'banaadir', 'Shibis'),
  ('banaadir-waaberi', 'banaadir', 'Waaberi'),
  ('banaadir-wadajir', 'banaadir', 'Wadajir'),
  ('banaadir-warta-nabadda', 'banaadir', 'Warta Nabadda'),
  ('banaadir-yaaqshiid', 'banaadir', 'Yaaqshiid'),
  ('banaadir-garasbaaley', 'banaadir', 'Garasbaaley'),
  ('banaadir-darusalaam', 'banaadir', 'Darusalaam'),
  ('banaadir-gubadley', 'banaadir', 'Gubadley'),
  ('lower-shabelle-marka', 'lower-shabelle', 'Marka'),
  ('lower-shabelle-afgooye', 'lower-shabelle', 'Afgooye'),
  ('lower-shabelle-baraawe', 'lower-shabelle', 'Baraawe'),
  ('lower-shabelle-kurtunwaarey', 'lower-shabelle', 'Kurtunwaarey'),
  ('lower-shabelle-qoryooley', 'lower-shabelle', 'Qoryooley'),
  ('lower-shabelle-sablaale', 'lower-shabelle', 'Sablaale'),
  ('lower-shabelle-wanlaweyn', 'lower-shabelle', 'Wanlaweyn'),
  ('bay-baydhabo', 'bay', 'Baydhabo'),
  ('bay-buurhakaba', 'bay', 'Buurhakaba'),
  ('bay-diinsoor', 'bay', 'Diinsoor'),
  ('bay-qansaxdheere', 'bay', 'Qansaxdheere'),
  ('bakool-xudur', 'bakool', 'Xudur'),
  ('bakool-ceelbarde', 'bakool', 'Ceelbarde'),
  ('bakool-tiyeeglow', 'bakool', 'Tiyeeglow'),
  ('bakool-waajid', 'bakool', 'Waajid'),
  ('bakool-rabdhuure', 'bakool', 'Rabdhuure'),
  ('gedo-garbahaarey', 'gedo', 'Garbahaarey'),
  ('gedo-baardheere', 'gedo', 'Baardheere'),
  ('gedo-beledxaawo', 'gedo', 'Beledxaawo'),
  ('gedo-ceelwaaq', 'gedo', 'Ceelwaaq'),
  ('gedo-doolow', 'gedo', 'Doolow'),
  ('gedo-luuq', 'gedo', 'Luuq'),
  ('middle-juba-buaale', 'middle-juba', 'Bu''aale'),
  ('middle-juba-jilib', 'middle-juba', 'Jilib'),
  ('middle-juba-saakow', 'middle-juba', 'Saakow'),
  ('lower-juba-kismaayo', 'lower-juba', 'Kismaayo'),
  ('lower-juba-afmadow', 'lower-juba', 'Afmadow'),
  ('lower-juba-badhaadhe', 'lower-juba', 'Badhaadhe'),
  ('lower-juba-jamaame', 'lower-juba', 'Jamaame');
