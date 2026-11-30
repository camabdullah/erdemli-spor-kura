# Erdemli Spor · Kura Töreni

Okul e-spor turnuvasının **fiziksel kura çekilişini** konferans salonunda yansıtmak için hazırlanmış, bağımlılıksız bir uygulama. Çekiliş sahnede yapılır; görevli çıkan ismi ve grubu kumandadan işler. Uygulama rastgele isim veya grup seçmez.

## Başlatma

Bilgisayarda Node.js 20 veya üzeri kurulu olmalı. Bu klasörde:

```sh
npm start
```

Tarayıcıda **http://localhost:4173** adresini açın. `npm install` gerekmez. Dosyalar bilgisayarınızdayken internet gerekmez; uygulama dış kaynak, font, müzik veya API indirmez.

## Salonda kullanım

1. Bilgisayarı HDMI ile projeksiyona bağlayın. Windows görüntü ayarlarında **Genişlet** seçin.
2. Kumandada turnuva adını, 8 / 16 / 32 oyunculuk düzeni ve isteğe bağlı katılımcı listesini kaydedin. Her grupta dört yer vardır.
3. **Seyirci ekranını aç** düğmesine basın. Açılan pencereyi projeksiyona taşıyın. **F** tuşu veya “Tam ekran” düğmesiyle büyütün.
4. Sahnede isim çekilince görevli ismi seçip **İsmi ekranda aç** düğmesine basar.
5. Grup fiziksel olarak çekilince veya baştan duyurulan A–B–C–D sırası uyarınca belli olunca görevli ilgili grup harfine basar. İsim o gruba yerleşir.
6. Sonunda **Gruplar** görünümünü açın. **Gruplar ve fikstür · CSV** ile sonuçları ve tek devre grup maçlarını indirin.

Kumanda ve seyirci penceresi **aynı bilgisayarda, aynı tarayıcı profilinde ve aynı adresten** açılmalı. Telefon veya başka bilgisayardan uzaktan kontrol desteği yoktur. `file://` üzerinden çift tıklayarak açmak iki ekranın haberleşmesini bazı tarayıcılarda engelleyebilir; `npm start` kullanın.

## Özellikler

- Açılış, canlı isim açma ve toplu grup ekranları.
- Lacivert stadyum atmosferi, özgün ışık grafikleri ve kısa yerleşme animasyonları.
- 2 / 4 / 8 grup; toplam 8 / 16 / 32 yer.
- Türkçe isimleri gözeten tekrar kontrolü, dolu grup ve liste dışı isim engelleme.
- Grup satırındaki **Düzenle** veya henüz yerleşmeyen isimde **İsmi düzelt** ile yazım düzeltme. Grup ve sıra korunur; katılımcı listesi, seyirci ekranı, yedek ve fikstür aynı anda güncellenir. Tekrarlanan isimler engellenir.
- Son yerleştirmeyi geri alma; henüz yerleşmeyen ismi iptal etme.
- Bu tarayıcıda otomatik kayıt, JSON yedeği indirme ve geri yükleme.
- Excel uyumlu UTF-8, noktalı virgülle ayrılmış CSV grup ve fikstür çıktısı.
- PDF’den alınmış Erdemliler Topluluğu logosu; kumanda ve seyirci üst başlığında.
- Ana kumandada **Kurayı sıfırla** düğmesi: onay ve yedeklemeden sonra yerleştirmeleri temizler, listeyi korur ve açılışa döner.
- İsteğe bağlı, uygulamanın sentezlediği yükseliş, yerleşme ve final fanfarı sesleri. Seyirci ekranında bir kez **Sesi etkinleştir** düğmesine basılmalı. Kumandadaki **Seyirci ekranında sesi dene** düğmesiyle ses kontrolü yapılabilir. Hazır müzik veya resmî UEFA varlığı içermez.
- Azaltılmış hareket tercihi, klavye odağı ve canlı durum bildirimleri.

Katılımcı listesi boşsa isimler tek tek girilebilir. Liste eklenirse yalnızca listede bulunan oyuncular açılabilir. Liste grup kapasitesinden az olabilir; dört kişilik eksiksiz gruplar için kapasiteyi doldurun. Puan tablosu ve eleme maçlarının skor takibi bu sürümün kapsamına dahil değildir.

## Kayıtlar ve yedekler

İsimler ve kura ilerlemesi yalnızca kullandığınız tarayıcının yerel depolamasında saklanır; GitHub’a veya bir sunucuya gönderilmez. Başka profil, gizli pencere veya farklı adres ayrı kayıt oluşturur. Tarayıcı verilerini silmek kayıtları siler. Törenden önce ve sonra **Kura yedeğini indir** düğmesini kullanın. Yedeği paylaşmanız içindeki isimleri de paylaşır.

Sıfırlama ve yedekten geri yükleme işlemleri onay ister ve mevcut durumu önce yedek olarak indirmeyi başlatır. Tarayıcınız indirmeyi engellerse yedeği ayrıca kaydedin.

## GitHub Pages

Bu dosyalar doğrudan statik olarak yayınlanabilir. Depoda **Settings → Pages → Deploy from a branch → main / root** seçin. Pages etkinleştirildiğinde GitHub’ın verdiği adresten kumandayı açın; seyirci ekranı düğmesi aynı yayın içindeki ekranı açar. GitHub Pages yayını kendi başına çevrimdışı kullanım sağlamaz: internet olmayan salonda depoyu önceden indirip yerel sunucuyu kullanın.

Depoyu herkese açık yayınlasanız bile törende girdiğiniz isimler kaynak koduna eklenmez. Pages hizmeti veya depo görünürlüğü bu dosyaları yüklemekle otomatik olarak etkinleştirilmez.

## Kontroller

```sh
npm test
```

Testler kura kısıtlarını, yedek doğrulamayı, geri almayı, durum geçişlerini ve fikstürü denetler. Sunucu yalnızca `127.0.0.1` üzerinde dinler, klasörün yalnızca uygulama dosyalarını sunar.
