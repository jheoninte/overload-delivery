import { nativeBuild } from '../platform/runtime';

export const LANGUAGES = ['en', 'fr', 'it', 'de', 'es', 'tr', 'ko'] as const;
export type Language = typeof LANGUAGES[number];
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', fr: 'Français', it: 'Italiano', de: 'Deutsch', es: 'Español', tr: 'Türkçe', ko: '한국어' };
// English keys; columns: French, Italian, German, Spanish, Turkish, Korean.
export const MESSAGES = {
  'Share usage analytics': ['Partager les statistiques', 'Condividi statistiche', 'Nutzungsstatistik teilen', 'Compartir estadísticas', 'Kullanım istatistiklerini paylaş', '사용 통계 공유'],
  'Optional gameplay statistics. You can turn this off anytime.': ['Statistiques facultatives. Désactivables à tout moment.', 'Statistiche facoltative. Puoi disattivarle in ogni momento.', 'Freiwillige Spielstatistik. Jederzeit abschaltbar.', 'Estadísticas opcionales. Puedes desactivarlas cuando quieras.', 'İsteğe bağlı oyun istatistikleri. İstediğiniz zaman kapatabilirsiniz.', '선택 사항인 플레이 통계입니다. 언제든 끌 수 있습니다.'],
  'Ad privacy choices': ['Confidentialité des annonces', 'Privacy degli annunci', 'Datenschutz für Werbung', 'Privacidad de anuncios', 'Reklam gizlilik tercihleri', '광고 개인정보 선택'],
  'Test ads enabled': ['Annonces de test activées', 'Annunci di prova attivi', 'Testwerbung aktiviert', 'Anuncios de prueba activados', 'Test reklamları etkin', '테스트 광고 사용 중'],
  'Please try again': ['Veuillez réessayer', 'Riprova', 'Bitte erneut versuchen', 'Inténtalo de nuevo', 'Lütfen tekrar deneyin', '다시 시도해 주세요'],
  'Stage': ['Étape', 'Tappa', 'Strecke', 'Etapa', 'Bölüm', '코스'],
  'Garage': ['Garage', 'Officina', 'Werkstatt', 'Taller', 'Garaj', '정비실'],
  'Coins': ['Pièces', 'Monete', 'Münzen', 'Monedas', 'Altın', '코인'],
  'On arrival': ["À l’arrivée", "All’arrivo", 'Bei Ankunft', 'Al llegar', 'Varışta', '도착 시'],
  'Consolation': ['Compensation', 'Consolazione', 'Trostpreis', 'Compensación', 'Teselli', '위로금'],
  'Cargo': ['Colis', 'Carico', 'Ladung', 'Carga', 'Yük', '화물'],
  'Settings': ['Réglages', 'Impostazioni', 'Einstellungen', 'Ajustes', 'Ayarlar', '설정'],
  'Privacy policy': ['Confidentialité', 'Privacy', 'Datenschutz', 'Privacidad', 'Gizlilik', '개인정보처리방침'],
  'Contact support': ['Assistance', 'Assistenza', 'Support kontaktieren', 'Contactar soporte', 'Destek', '고객 지원'],
  'Language': ['Langue', 'Lingua', 'Sprache', 'Idioma', 'Dil', '언어'],
  'Pause': ['Pause', 'Pausa', 'Pause', 'Pausa', 'Duraklat', '일시정지'],
  'Continue': ['Continuer', 'Continua', 'Weiter', 'Continuar', 'Devam et', '계속하기'],
  'Sound': ['Son', 'Audio', 'Ton', 'Sonido', 'Ses', '소리'],
  'Sound on': ['Activer le son', 'Attiva audio', 'Ton an', 'Activar sonido', 'Sesi aç', '소리 켜기'],
  'Sound off': ['Couper le son', 'Disattiva audio', 'Ton aus', 'Silenciar', 'Sesi kapat', '소리 끄기'],
  'Reload cargo': ['Recharger', 'Ricarica', 'Neu beladen', 'Volver a cargar', 'Yeniden yükle', '다시 적재'],
  'Rotate cargo': ['Tourner le colis', 'Ruota il carico', 'Ladung drehen', 'Girar carga', 'Yükü döndür', '화물 회전'],
  'Drive': ['Partir', 'Parti', 'Losfahren', 'Salir', 'Yola çık', '출발하기'],
  'Load a parcel': ['Chargez un colis', 'Carica un pacco', 'Ein Paket aufladen', 'Carga un paquete', 'Bir paket yükle', '화물을 실어주세요'],
  'Next stage': ['Étape suivante', 'Prossima tappa', 'Nächste Strecke', 'Siguiente etapa', 'Sonraki bölüm', '다음 스테이지'],
  'All deliveries complete!': ['Toutes les livraisons terminées !', 'Tutte le consegne completate!', 'Alle Lieferungen geschafft!', '¡Todas las entregas completas!', 'Tüm teslimatlar tamamlandı!', '모든 배송 완료!'],
  'Delivering': ['Livraison en cours', 'Consegna in corso', 'Unterwegs', 'En camino', 'Teslimat sürüyor', '배송 중'],
  'Load your truck': ['Chargez votre camion', 'Carica il camion', 'Belade deinen Laster', 'Carga tu camión', 'Kamyonunu yükle', '화물을 트럭에 쌓아 보세요'],
  'Drag a parcel onto the truck': ['Glissez un colis sur le camion', 'Trascina un pacco sul camion', 'Ziehe ein Paket auf den Laster', 'Arrastra un paquete al camión', 'Bir paketi kamyona sürükle', '화물을 트럭 위로 드래그하세요'],
  'Release to load': ['Relâchez pour charger', 'Rilascia per caricare', 'Zum Laden loslassen', 'Suelta para cargar', 'Yüklemek için bırak', '놓아서 적재하세요'],
  'Find a clear space in the truck': ['Trouvez une place libre', 'Trova uno spazio libero', 'Suche einen freien Platz', 'Busca un espacio libre', 'Kamyonda boş bir yer bul', '짐칸 안의 빈 공간으로 옮기세요'],
  'Invalid drops return to the dock': ['Sinon, retour au quai', 'Altrimenti torna al molo', 'Ungültige Ablage: zurück zum Depot', 'Si no cabe, vuelve al muelle', 'Sığmazsa iskeleye döner', '놓을 수 없으면 적재대로 돌아갑니다'],
  'More cargo, more coins': ['Plus de colis, plus de pièces', 'Più carico, più monete', 'Mehr Ladung, mehr Münzen', 'Más carga, más monedas', 'Daha çok yük, daha çok altın', '많이 실을수록 보상이 커집니다'],
  '{mult}× load · {coins} coins on arrival': ['Charge ×{mult} · {coins} pièces à l’arrivée', 'Carico ×{mult} · {coins} monete all’arrivo', '{mult}× Ladung · {coins} Münzen bei Ankunft', 'Carga ×{mult} · {coins} monedas al llegar', '{mult}× yük · varışta {coins} altın', '적재 {mult}배 · 도착 시 {coins} 코인'],
  'Easy on the hills': ['Doucement dans les côtes', 'Piano sulle colline', 'Langsam über die Hügel', 'Despacio en las colinas', 'Yokuşlarda yavaşla', '언덕에서는 천천히'],
  'Keep your cargo aboard': ['Gardez les colis à bord', 'Non perdere il carico', 'Halte die Ladung an Bord', 'No pierdas la carga', 'Yükünü düşürme', '화물이 떨어지지 않게 운전하세요'],
  'Delivery complete!': ['Livraison réussie !', 'Consegna completata!', 'Lieferung geschafft!', '¡Entrega completada!', 'Teslimat tamamlandı!', '배송 완료!'],
  'Visit the garage or try the next stage': ['Passez au garage ou continuez', 'Visita l’officina o continua', 'Zur Werkstatt oder nächsten Strecke', 'Visita el taller o continúa', 'Garaja git veya sonraki bölüme geç', '정비실을 방문하거나 다음 코스로 가세요'],
  'Ready? Press a pedal': ['Prêt ? Appuyez sur une pédale', 'Pronto? Premi un pedale', 'Bereit? Drücke ein Pedal', '¿Listo? Pisa un pedal', 'Hazır mısın? Pedala bas', '준비되면 페달을 누르세요'],
  'Brake': ['Frein', 'Freno', 'Bremse', 'Freno', 'Fren', '브레이크'],
  'Gas': ['Accélérer', 'Accelera', 'Gas', 'Acelerar', 'Gaz', '가속'],
  'Take a breather': ['Une petite pause', 'Una piccola pausa', 'Kurze Pause', 'Un pequeño descanso', 'Kısa bir mola', '잠깐 쉬어가기'],
  'Your cargo is safe while paused': ['Les colis attendent votre retour', 'Il carico ti aspetta', 'Deine Ladung wartet auf dich', 'Tu carga te espera', 'Yükün seni bekliyor', '일시정지 중에는 화물이 움직이지 않아요'],
  'Back to the dock': ['Retour au quai', 'Torna al molo', 'Zurück zum Depot', 'Volver al muelle', 'İskeleye dön', '배송소로 돌아가기'],
  'Close': ['Fermer', 'Chiudi', 'Schließen', 'Cerrar', 'Kapat', '닫기'],
  'Save unavailable · this session only': ['Sauvegarde indisponible · session actuelle', 'Salvataggio non disponibile · solo sessione', 'Speichern nicht möglich · nur diese Sitzung', 'Sin guardado · solo esta sesión', 'Kayıt yok · yalnızca bu oturum', '저장 불가 · 이 창에서만 유지'],
  'Rewinding…': ['Retour en arrière…', 'Riavvolgimento…', 'Zeit wird zurückgedreht…', 'Rebobinando…', 'Geri sarılıyor…', '시간을 되감는 중'],
  'Waiting for the ad…': ['Publicité en cours…', 'Pubblicità in corso…', 'Werbung läuft…', 'Esperando al anuncio…', 'Reklam bekleniyor…', '광고 응답을 기다리는 중'],
  'Free local practice': ['Entraînement local gratuit', 'Prova locale gratuita', 'Kostenlose lokale Übung', 'Práctica local gratuita', 'Ücretsiz yerel deneme', '광고 없는 개발 연습'],
  'Reward not confirmed. Try again.': ['Récompense non confirmée. Réessayez.', 'Premio non confermato. Riprova.', 'Belohnung nicht bestätigt. Erneut versuchen.', 'Premio no confirmado. Inténtalo de nuevo.', 'Ödül doğrulanmadı. Tekrar dene.', '보상이 확인되지 않았어요. 다시 시도하세요.'],
  'Ads unavailable. You can reload and retry.': ['Publicités indisponibles. Rechargez et réessayez.', 'Pubblicità non disponibile. Ricarica e riprova.', 'Keine Werbung verfügbar. Neu beladen und versuchen.', 'Anuncios no disponibles. Vuelve a cargar.', 'Reklam yok. Yeniden yükleyip dene.', '광고를 불러올 수 없어요. 다시 적재해서 도전하세요.'],
  'Truck overturned': ['Camion renversé', 'Camion ribaltato', 'Laster umgekippt', 'Camión volcado', 'Kamyon devrildi', '트럭이 뒤집혔어요'],
  'Off the road': ['Sortie de route', 'Fuori strada', 'Von der Straße abgekommen', 'Fuera de la carretera', 'Yoldan çıktın', '길 아래로 떨어졌어요'],
  'Cargo lost': ['Colis perdus', 'Carico perso', 'Ladung verloren', 'Carga perdida', 'Yük kayboldu', '화물을 모두 잃었어요'],
  'Go back up to {seconds}s and try again': ['Revenez jusqu’à {seconds} s en arrière', 'Torna indietro fino a {seconds} s e riprova', 'Bis zu {seconds} s zurück und erneut versuchen', 'Retrocede hasta {seconds} s e inténtalo de nuevo', '{seconds} sn geri dön ve tekrar dene', '최대 {seconds}초 전으로 돌아가 다시 도전하세요'],
  'Not enough driving history yet': ['Pas encore assez de trajet enregistré', 'Non ci sono ancora abbastanza dati', 'Noch nicht genug Fahrt aufgezeichnet', 'Aún no hay suficiente recorrido guardado', 'Henüz yeterli sürüş kaydı yok', '아직 되감을 주행 기록이 부족해요'],
  'Watch ad · rewind {seconds}s': ['Publicité · revenir de {seconds} s', 'Pubblicità · riavvolgi {seconds} s', 'Werbung · {seconds} s zurück', 'Ver anuncio · retroceder {seconds} s', 'Reklam izle · {seconds} sn geri sar', '광고 보고 {seconds}초 되감기'],
  'Rewind practice · no ad': ['Essai de retour · sans publicité', 'Prova riavvolgimento · senza pubblicità', 'Zurückspulen üben · ohne Werbung', 'Practicar rebobinado · sin anuncio', 'Geri sarma denemesi · reklamsız', '되감기 연습 · 광고 없음'],
  'Retry · +{coins} coins': ['Réessayer · +{coins} pièces', 'Riprova · +{coins} monete', 'Neuer Versuch · +{coins} Münzen', 'Reintentar · +{coins} monedas', 'Tekrar dene · +{coins} altın', '다시 적재 · 위로금 +{coins} 코인'],
  'Consolation: {coins} coins': ['Consolation : {coins} pièces', 'Consolazione: {coins} monete', 'Trostpreis: {coins} Münzen', 'Consuelo: {coins} monedas', 'Teselli: {coins} altın', '위로금 {coins} 코인을 받았어요'],
  'Upgrade your truck': ['Améliorez votre camion', 'Potenzia il camion', 'Verbessere deinen Laster', 'Mejora tu camión', 'Kamyonunu geliştir', '내 트럭 키우기'],
  'Upgrades equip immediately and reset your cargo': ['Amélioration immédiate ; colis à recharger', 'Potenziamento immediato; ricarica il carico', 'Sofort eingebaut; Ladung wird zurückgesetzt', 'Se equipa al instante y reinicia la carga', 'Hemen takılır; yükün sıfırlanır', '구매하면 바로 장착하고 화물을 다시 적재합니다'],
  'Engine': ['Moteur', 'Motore', 'Motor', 'Motor', 'Motor', '엔진'],
  'Suspension': ['Suspension', 'Sospensioni', 'Federung', 'Suspensión', 'Süspansiyon', '서스펜션'],
  'Truck bed': ['Plateau', 'Cassone', 'Ladefläche', 'Caja', 'Kasa', '짐칸'],
  'Tires': ['Pneus', 'Pneumatici', 'Reifen', 'Neumáticos', 'Lastikler', '타이어'],
  'Climb steeper hills': ['Gravissez les côtes', 'Affronta salite più ripide', 'Steilere Hügel meistern', 'Sube colinas más empinadas', 'Dik yokuşları aş', '더 힘차게 언덕 너머로'],
  'Smooth out the bumps': ['Amortissez les bosses', 'Attutisci i sobbalzi', 'Unebenheiten abfedern', 'Suaviza los baches', 'Sarsıntıları azalt', '흔들리는 화물을 부드럽게'],
  'Make room for more': ['Emportez plus de colis', 'Fai spazio a più carico', 'Mehr Platz für Ladung', 'Haz sitio para más', 'Daha fazla yüke yer aç', '하나 더 싣는 여유'],
  'Grip the trail': ['Accrochez le sentier', 'Aderisci al sentiero', 'Mehr Halt auf der Strecke', 'Agárrate al camino', 'Yola tutun', '미끄러운 길에도 단단하게'],
  'Level {level}': ['Niveau {level}', 'Livello {level}', 'Stufe {level}', 'Nivel {level}', 'Seviye {level}', '레벨 {level}'],
  'Max level': ['Niveau maximal', 'Livello massimo', 'Höchste Stufe', 'Nivel máximo', 'En yüksek seviye', '최고 레벨'],
  'Buy · {coins}': ['Acheter · {coins}', 'Acquista · {coins}', 'Kaufen · {coins}', 'Comprar · {coins}', 'Satın al · {coins}', '구매 · {coins}'],
  '{coins} more coins needed': ['Il manque {coins} pièces', 'Servono altre {coins} monete', 'Noch {coins} Münzen nötig', 'Faltan {coins} monedas', '{coins} altın daha gerekli', '{coins} 코인 더 필요'],
  'Ready to equip': ['Prêt à installer', 'Pronto da montare', 'Bereit zum Einbau', 'Listo para equipar', 'Takılmaya hazır', '장착 가능'],
  'Equipped! Reload your cargo.': ['Installé ! Rechargez les colis.', 'Montato! Ricarica il carico.', 'Eingebaut! Ladung neu aufladen.', '¡Equipado! Vuelve a cargar.', 'Takıldı! Yükünü yeniden yerleştir.', '장착 완료! 화물을 다시 적재하세요.'],
  'Check your coins and upgrade level': ['Vérifiez vos pièces et le niveau', 'Controlla monete e livello', 'Münzen und Stufe prüfen', 'Comprueba monedas y nivel', 'Altınını ve seviyeni kontrol et', '코인과 레벨을 다시 확인해 주세요'],
  'New look at level {level}': ['Nouveau style au niveau {level}', 'Nuovo aspetto al livello {level}', 'Neuer Look ab Stufe {level}', 'Nuevo aspecto en nivel {level}', '{level}. seviyede yeni görünüm', '레벨 {level}에서 외형 변화'],
  'Full upgrade equipped': ['Amélioration maximale installée', 'Potenziamento massimo montato', 'Vollständig aufgerüstet', 'Mejora máxima equipada', 'Tam geliştirme takıldı', '최종 업그레이드 장착'],
  'Delivery receipt': ['Bilan de livraison', 'Riepilogo consegna', 'Lieferbeleg', 'Resumen de entrega', 'Teslimat özeti', '배송 내역'],
  '{count} delivered · {mult}× load': ['{count} livrés · charge ×{mult}', '{count} consegnati · carico ×{mult}', '{count} geliefert · {mult}× Ladung', '{count} entregados · carga ×{mult}', '{count} teslimat · {mult}× yük', '{count}개 배송 · 적재 {mult}배'],
  'Replay reward: 60%': ['Récompense de rejeu : 60 %', 'Premio rigiocata: 60%', 'Wiederholungsbonus: 60 %', 'Recompensa al repetir: 60 %', 'Tekrar ödülü: %60', '재도전 보상 60%'],
  'Watch ad · double coins': ['Publicité · doubler les pièces', 'Pubblicità · monete doppie', 'Werbung · doppelte Münzen', 'Ver anuncio · monedas dobles', 'Reklam izle · iki kat altın', '광고 보고 코인 2배'],
  'Double practice · no ad': ['Essai double · sans publicité', 'Prova raddoppio · senza pubblicità', 'Verdopplung üben · ohne Werbung', 'Practicar doble · sin anuncio', 'İki kat denemesi · reklamsız', '2배 연습 · 광고 없음'],
  'Double reward claimed': ['Double récompense reçue', 'Premio doppio ricevuto', 'Doppelte Belohnung erhalten', 'Premio doble recibido', 'İki kat ödül alındı', '2배 수령 완료'],
  '+{coins} coins received': ['+{coins} pièces reçues', '+{coins} monete ricevute', '+{coins} Münzen erhalten', '+{coins} monedas recibidas', '+{coins} altın alındı', '추가 {coins} 코인을 받았어요'],
  '3D graphics unavailable': ['Affichage 3D indisponible', 'Grafica 3D non disponibile', '3D-Grafik nicht verfügbar', 'Gráficos 3D no disponibles', '3B grafikler kullanılamıyor', '입체 화면을 불러올 수 없습니다'],
  'Enable hardware acceleration in a WebGL browser': ['Activez l’accélération matérielle dans un navigateur WebGL', 'Attiva l’accelerazione hardware in un browser WebGL', 'Hardwarebeschleunigung in einem WebGL-Browser aktivieren', 'Activa la aceleración de hardware en un navegador WebGL', 'WebGL tarayıcısında donanım hızlandırmayı aç', 'WebGL 브라우저에서 하드웨어 가속을 켜주세요'],
  'Drag cargo. Rotate with R, Space or the rotate button.': ['Glissez les colis. Tournez avec R, Espace ou le bouton.', 'Trascina il carico. Ruota con R, Spazio o il pulsante.', 'Ladung ziehen. Mit R, Leertaste oder Drehtaste drehen.', 'Arrastra la carga. Gira con R, Espacio o el botón.', 'Yükü sürükle. R, Boşluk veya döndür düğmesini kullan.', '화물을 드래그하고 R, Space 또는 회전 버튼으로 회전하세요'],
  'Mud': ['Boue', 'Fango', 'Schlamm', 'Barro', 'Çamur', '진흙'],
  'Broken: {count}': ['Cassés : {count}', 'Rotti: {count}', 'Zerbrochen: {count}', 'Rotos: {count}', 'Kırılan: {count}', '파손 {count}'],
} as const satisfies Record<string, readonly [string, string, string, string, string, string]>;
export type MessageKey = keyof typeof MESSAGES;
export function supportedLanguage(value: unknown): Language | null {
  if (typeof value !== 'string') return null;
  const code = value.toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.includes(code as Language) ? code as Language : null;
}
export function resolveLanguage(saved: unknown, sdk: unknown, browser: unknown): Language {
  const choice = supportedLanguage(saved);
  if (choice) return choice;
  if (typeof sdk === 'string') return supportedLanguage(sdk) ?? 'en';
  return supportedLanguage(browser) ?? 'en';
}
let language: Language = 'en';
let explicit = false;
export function getLanguage(): Language { return language; }
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  const text = language === 'en' ? key : MESSAGES[key][LANGUAGES.indexOf(language) - 1];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
}
export function number(value: number): string { return value.toLocaleString(language); }
export function setLanguage(next: Language, save = true): void {
  language = next;
  if (save) {
    explicit = true;
    try { localStorage.setItem('overload-delivery.language', next); } catch { /* Session only. */ }
    const url = new URL(location.href); url.searchParams.delete('lang'); history.replaceState(null, '', url);
  }
  document.documentElement.lang = next;
  window.dispatchEvent(new Event('languagechange'));
}
export function initializeLanguage(): void {
  let saved: string | null = null;
  try { saved = localStorage.getItem('overload-delivery.language'); } catch { /* Storage is optional. */ }
  const query = supportedLanguage(new URLSearchParams(location.search).get('lang'));
  explicit = !!query || !!supportedLanguage(saved);
  let sdk: unknown;
  try { sdk = nativeBuild ? undefined : window.PokiSDK?.getLanguage?.(); } catch { /* Platform language is optional. */ }
  setLanguage(query ?? resolveLanguage(saved, sdk, navigator.language), false);
}
export function applySdkLanguage(value: unknown): void { if (!explicit) setLanguage(resolveLanguage(null, value, navigator.language), false); }

const STAGE_TITLES: Record<Language, readonly string[]> = {
 en: ['Village lane', 'Bumpy alley', 'First climb', 'Creaky bridge', 'Muddy farm', 'Rolling trail', 'Low tunnel', 'Moving day', 'Seesaw canyon', 'Construction jumps', 'Mud & bumps', 'Glass festival', 'Rollercoaster hills', 'The gauntlet', 'Legendary delivery'],
 fr: ['Route du village', 'Ruelle bosselée', 'Première montée', 'Pont grinçant', 'Ferme boueuse', 'Sentier roulant', 'Tunnel bas', 'Déménagement', 'Canyon à bascule', 'Sauts du chantier', 'Boue et bosses', 'Fête du verre', 'Montagnes russes', 'Le grand défi', 'Livraison légendaire'],
 it: ['Via del villaggio', 'Vicolo sconnesso', 'Prima salita', 'Ponte scricchiolante', 'Fattoria fangosa', 'Sentiero rotolante', 'Tunnel basso', 'Trasloco', 'Canyon oscillante', 'Salti del cantiere', 'Fango e dossi', 'Festa del vetro', 'Montagne russe', 'La grande sfida', 'Consegna leggendaria'],
 de: ['Dorfstraße', 'Holprige Gasse', 'Erster Anstieg', 'Knarrende Brücke', 'Schlammiger Hof', 'Rollender Pfad', 'Niedriger Tunnel', 'Umzugstag', 'Wippenschlucht', 'Baustellensprünge', 'Schlamm und Bodenwellen', 'Glasfestival', 'Achterbahnhügel', 'Hindernisparcours', 'Legendäre Lieferung'],
 es: ['Camino del pueblo', 'Callejón con baches', 'Primera subida', 'Puente crujiente', 'Granja embarrada', 'Sendero rodante', 'Túnel bajo', 'Día de mudanza', 'Cañón oscilante', 'Saltos de obra', 'Barro y baches', 'Festival del vidrio', 'Montaña rusa', 'El gran desafío', 'Entrega legendaria'],
 tr: ['Köy yolu', 'Tümsekli sokak', 'İlk tırmanış', 'Gıcırdayan köprü', 'Çamurlu çiftlik', 'Yuvarlanan patika', 'Alçak tünel', 'Taşınma günü', 'Tahterevalli kanyonu', 'İnşaat atlayışları', 'Çamur ve tümsekler', 'Cam festivali', 'Lunapark tepeleri', 'Zorlu parkur', 'Efsanevi teslimat'],
 ko: ['평화로운 마을길', '과속방지턱 골목', '첫 번째 오르막', '삐걱이는 나무다리', '진흙탕 농장', '굴러가는 통나무길', '낮은 터널 주의', '이사 가는 날', '시소 협곡', '공사장 점프대', '진흙과 방지턱', '유리 공예 축제', '롤러코스터 언덕', '지옥의 복합 코스', '전설의 풀적재 배달'],
};
export function stageName(id: number): string { return STAGE_TITLES[language][id - 1] ?? String(id); }
export function translateDocument(): void {
  for (const attribute of ['text', 'title', 'aria-label'] as const) {
    document.querySelectorAll<HTMLElement>(`[data-i18n-${attribute}]`).forEach((el) => {
      const key = el.getAttribute(`data-i18n-${attribute}`) as MessageKey;
      if (!(key in MESSAGES)) throw new Error(`Unknown translation: ${key}`);
      if (attribute === 'text') el.textContent = t(key); else el.setAttribute(attribute, t(key));
    });
  }
}
