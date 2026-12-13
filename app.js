/* SCENE 27 | jQuery: 이벤트 위임, DOM 생성, 상태/시각효과. Swiper: 추천 영화 슬라이드.
 * AI 활용 범위와 검증 결과: README.md 참조. 서버 결제/예약이 없는 로컬 예매 체험입니다. */
'use strict';
$(function () {
  const STORAGE_KEY = 'scene27.bookings.v1';
  const PRICE = 14000;
  const theaters = ['SCENE 27 홍대 · 1관', 'SCENE 27 강남 · 2관', 'SCENE 27 성수 · 3관'];
  const times = ['10:20', '13:10', '16:00', '19:20', '22:10'];
  let movies = [], genre = '전체', keyword = '', heroSwiper, toastTimer, booking, lastFocus, storageNotice = false;
  const won = n => n.toLocaleString('ko-KR') + '원';
  const $text = (tag, value, cls) => $('<' + tag + '>').text(value).addClass(cls || '');
  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').stop(true, true).text(message).fadeIn(160);
    toastTimer = setTimeout(() => $('#toast').fadeOut(220), 3600);
  }
  function validRecord(r) {
    return r && typeof r.id === 'string' && typeof r.title === 'string' && typeof r.movieId === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && theaters.includes(r.theater) && times.includes(r.time) && Array.isArray(r.seats) && r.seats.length >= 1 && r.seats.length <= 6 && new Set(r.seats).size === r.seats.length && r.seats.every(s => /^[A-F](?:[1-9]|10)$/.test(s)) && r.total === r.seats.length * PRICE;
  }
  function readBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data) || !data.every(validRecord)) throw new Error('invalid saved data');
      return data;
    } catch (error) {
      if (!storageNotice) { toast('예매 내역을 읽지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); storageNotice = true; }
      return null;
    }
  }
  function saveBookings(records) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); return true; }
    catch (error) { toast('저장 공간을 사용할 수 없어 처리하지 못했어요. 브라우저 설정을 확인해 주세요.'); return false; }
  }
  function updateCount() { const list = readBookings(); $('#booking-count').text(list ? list.length : '–'); }
  function showDialog(id) {
    lastFocus = document.activeElement;
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    const dialog = document.getElementById(id);
    dialog.showModal(); $('body').addClass('modal-open'); heroSwiper?.autoplay.stop();
  }
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('close', () => {
      if (!document.querySelector('dialog[open]')) {
        $('body').removeClass('modal-open');
        if ($('#autoplay').attr('aria-label')?.includes('일시 정지')) heroSwiper?.autoplay.start();
        lastFocus?.focus();
      }
    });
  });
  $('.close-dialog').on('click', function () { this.closest('dialog').close(); });
  function errorBox(message) { $('#booking-error').remove(); $('#booking-body').append($text('div', message, 'error').attr({id:'booking-error',role:'alert',tabindex:'-1'})); $('#booking-error').trigger('focus'); }
  function dateKey(offset) {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    const get = type => Number(parts.find(p => p.type === type).value);
    return new Date(Date.UTC(get('year'), get('month') - 1, get('day') + offset)).toISOString().slice(0,10);
  }
  const dateLabel = value => new Intl.DateTimeFormat('ko-KR', {month:'long',day:'numeric',weekday:'short',timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));
  function buildHero() {
    $('#hero-slides').empty();
    movies.slice(0,3).forEach(m => {
      const slide = $('<div class="swiper-slide hero-slide">');
      slide.append($('<img>').attr({src:m.hero,alt:'',loading:'eager'}));
      const copy = $('<div class="hero-copy">');
      copy.append($text('span', m.feature, 'hero-tag'), $text('h2', m.title), $text('p',m.english,'hero-subtitle'), $text('p',m.tagline));
      copy.append($('<div class="hero-meta">').append($text('span',m.age === '전체' ? 'ALL' : m.age,'age '+(m.age === '전체' ? 'all':'')), $text('span',m.genre), $text('span',m.runtime+'분'), $text('span','★ '+m.rating,'rating')));
      copy.append($text('button','지금 예매하기','button primary book-movie').attr('data-id',m.id), $text('button','영화 상세','button secondary movie-detail').attr('data-id',m.id));
      $('#hero-slides').append(slide.append(copy));
    });
    heroSwiper?.destroy(true,true);
    heroSwiper = new Swiper('.hero-swiper',{loop:true,speed:700,autoplay:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : {delay:6500,disableOnInteraction:false},pagination:{el:'.swiper-pagination',clickable:true},navigation:{nextEl:'.hero-next',prevEl:'.hero-prev'},a11y:{prevSlideMessage:'이전 추천 영화',nextSlideMessage:'다음 추천 영화',paginationBulletMessage:'추천 영화 {{index}} 보기'}});
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) $('#autoplay').text('▶').attr('aria-label','추천 영화 자동 재생 시작');
  }
  async function loadMovies() {
    $('#catalog-state').show().empty().append($('<div class="loader">'),$text('h2','상영작을 불러오고 있어요'),$text('p','잠시 후 영화 목록이 나타납니다.'));
    $('#result-count').text('영화를 불러오는 중입니다.');
    try {
      const response = await fetch('./movies.json', {cache:'no-cache'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const data = await response.json();
      if (!Array.isArray(data) || !data.length || !data.every(m => Number.isInteger(m.id) && typeof m.title==='string' && typeof m.director==='string' && typeof m.genre==='string' && Number.isFinite(m.runtime) && Number.isFinite(m.rating) && typeof m.poster==='string' && typeof m.hero==='string')) throw new Error('invalid data');
      movies = data; $('#catalog-state').hide(); buildHero(); renderMovies();
    } catch (error) {
      $('#catalog-state').empty().append($text('h2','영화를 불러오지 못했어요'),$text('p','연결을 확인한 뒤 다시 시도해 주세요.'), $text('button','다시 불러오기','button secondary retry'));
      $('#movie-grid').empty(); $('#result-count').text('불러오기 실패');
      $('.hero-swiper').css('min-height','0');
    }
  }
  function renderMovies() {
    const normalized = keyword.trim().toLocaleLowerCase('ko-KR');
    let result = movies.filter(m => (genre==='전체'||m.genre===genre) && (m.title+' '+m.director+' '+m.english).toLocaleLowerCase('ko-KR').includes(normalized));
    const sort = $('#sort').val();
    result.sort(sort === 'rating' ? (a,b)=>b.rating-a.rating : sort === 'title' ? (a,b)=>a.title.localeCompare(b.title,'ko') : sort === 'runtime' ? (a,b)=>a.runtime-b.runtime : (a,b)=>a.id-b.id);
    $('#result-count').empty().append($text('span', result.length+'편의 영화')).append(document.createTextNode(keyword ? ' · “'+keyword+'” 검색 결과' : ' · 취향에 맞는 한 편을 찾아보세요'));
    const grid = $('#movie-grid').empty();
    if (!result.length) {
      grid.append($('<div class="empty-state no-results">').append($text('h2','일치하는 영화가 없어요'),$text('p','다른 검색어나 장르로 다시 찾아보세요.'),$text('button','전체 영화 보기','button secondary reset-filters'))); return;
    }
    result.forEach(m => {
      const card = $('<article class="movie-card">');
      card.append($('<button class="poster-button movie-detail">').attr({'data-id':m.id,'aria-label':m.title+' 상세 정보'}).append($('<img>').attr({src:m.poster,alt:m.title+' 포스터',loading:'lazy',width:600,height:900}),$text('span',m.id.toString().padStart(2,'0'),'poster-rank'),$text('span','상세 보기','poster-more')));
      card.append($('<h2>').append($text('span',m.age==='전체'?'ALL':m.age,'age '+(m.age==='전체'?'all':'')),$text('span',m.title)));
      card.append($('<div class="meta">').append($text('span',m.genre+' · '+m.runtime+'분'),$text('span','★ '+m.rating.toFixed(1),'rating')));
      card.append($text('button','예매하기','book-movie').attr({'data-id':m.id,'aria-label':m.title+' 예매하기'})); grid.append(card);
    });
  }
  $('.genre-tabs').on('click','button',function(){ genre=$(this).data('genre'); $('.genre-tabs button').removeClass('active').attr('aria-pressed','false'); $(this).addClass('active').attr('aria-pressed','true'); renderMovies(); });
  $('#search-form').on('submit',function(e){e.preventDefault();keyword=$('#search').val().trim();renderMovies();});
  $('#search').on('input',function(){keyword=$(this).val().trim();renderMovies();});
  $('#sort').on('change',renderMovies);
  $(document).on('click','.reset-filters',function(){genre='전체';keyword='';$('#search').val('');$('.genre-tabs button').removeClass('active').attr('aria-pressed','false').first().addClass('active').attr('aria-pressed','true');renderMovies();$('#search').trigger('focus');});
  $(document).on('click','.retry',loadMovies);
  $(document).on('click','.movie-detail',function(){
    const m=movies.find(m=>m.id===Number($(this).attr('data-id'))); if(!m)return;
    const content=$('<div class="detail-layout">').append($('<img>').attr({src:m.poster,alt:m.title+' 포스터'}));
    const info=$('<div>').append($text('span',m.english,'english'),$text('h2',m.title).attr('id','detail-title'));
    info.append($('<div class="detail-meta">').append($text('span',m.age==='전체'?'전체 관람가':m.age+'세 이상 관람가'),$text('span',m.genre),$text('span',m.runtime+'분'),$text('span','★ '+m.rating,'rating')),$text('p',m.plot,'detail-plot'),$text('div','감독 '+m.director+' · 출연 '+m.cast,'credits'),$text('button','이 영화 예매하기','button primary book-movie').attr('data-id',m.id));
    $('#detail-body').empty().append(content.append(info));showDialog('detail-dialog');
  });
  function openBooking(id) {
    if(!movies.length){toast('영화 목록을 불러온 후 예매해 주세요.');return;}
    booking={movieId:id||movies[0].id,date:dateKey(1),theater:theaters[0],time:times[0],people:1,seats:[]};
    renderSchedule();showDialog('booking-dialog');
  }
  $(document).on('click','.book-movie',function(){openBooking(Number($(this).attr('data-id')));});
  $('.open-booking').on('click',()=>openBooking());
  function setStep(step){$('.steps li').removeClass('current').removeAttr('aria-current');$('.steps li[data-step="'+step+'"]').addClass('current').attr('aria-current','step');}
  function resetDialogScroll() { requestAnimationFrame(() => { document.getElementById('booking-dialog').scrollTop = 0; }); }
  function renderSchedule() {
    resetDialogScroll();
    setStep(1); const body=$('#booking-body').empty();
    const movieSelect=$('<select id="booking-movie" class="form-select">'); movies.forEach(m=>movieSelect.append($text('option',m.title+' · '+m.genre+' · '+m.runtime+'분').val(m.id))); movieSelect.val(booking.movieId);
    body.append($text('label','보고 싶은 영화','field-label').attr('for','booking-movie'),movieSelect,$text('span','상영 날짜','field-label'));
    const dates=$('<div class="choice-row" role="group" aria-label="상영 날짜">');
    for(let i=1;i<=7;i++){const key=dateKey(i), d=new Date(key+'T00:00:00Z');dates.append($('<button class="choice date-choice">').attr({'data-date':key,'aria-label':dateLabel(key),'aria-pressed':String(booking.date===key)}).toggleClass('selected',booking.date===key).append($text('small',(d.getUTCMonth()+1)+'월'),$text('strong',d.getUTCDate()),$text('small',['일','월','화','수','목','금','토'][d.getUTCDay()])));}
    body.append(dates,$text('label','영화관','field-label').attr('for','theater'));
    const theater=$('<select id="theater" class="form-select">');theaters.forEach(t=>theater.append($text('option',t).val(t)));body.append(theater.val(booking.theater),$text('span','상영 시간','field-label'));
    const slots=$('<div class="choice-row" role="group" aria-label="상영 시간">');times.forEach(t=>slots.append($text('button',t,'choice time-choice').attr({'data-time':t,'aria-pressed':String(booking.time===t)}).toggleClass('selected',booking.time===t)));body.append(slots,$text('p','내일부터 7일간의 가상 상영 일정입니다. 모든 상영관은 2D이며, 1인 14,000원입니다.','booking-caption'));
    body.append($('<div class="booking-actions">').append($text('span','실제 결제 없는 예매 체험','booking-caption'),$text('button','인원 · 좌석 선택','button primary').attr('id','to-seats')));
  }
  $('#booking-body').on('change','#booking-movie',function(){booking.movieId=Number($(this).val());booking.seats=[];});
  $('#booking-body').on('change','#theater',function(){booking.theater=$(this).val();booking.seats=[];});
  $('#booking-body').on('click','.date-choice',function(){booking.date=$(this).attr('data-date');booking.seats=[];$('.date-choice').removeClass('selected').attr('aria-pressed','false');$(this).addClass('selected').attr('aria-pressed','true');});
  $('#booking-body').on('click','.time-choice',function(){booking.time=$(this).attr('data-time');booking.seats=[];$('.time-choice').removeClass('selected').attr('aria-pressed','false');$(this).addClass('selected').attr('aria-pressed','true');});
  $('#booking-body').on('click','#to-seats',renderSeats);
  function sessionMatches(r){return r.movieId===booking.movieId&&r.date===booking.date&&r.time===booking.time&&r.theater===booking.theater;}
  function occupiedSeats(records) {
    // 일부 좌석은 이미 예매된 상황을 체험하기 위한 샘플입니다. 실제 예매는 세션별로 합칩니다.
    const seed=booking.movieId+Number(booking.date.slice(-2))+times.indexOf(booking.time)+theaters.indexOf(booking.theater);
    const occupied=['A'+(seed%9+1),'C'+(seed%7+2),'D'+(seed%8+1),'D'+(seed%8+2),'F'+(seed%9+1)];
    records.filter(sessionMatches).forEach(r=>occupied.push(...r.seats));return new Set(occupied);
  }
  function renderSeats() {
    resetDialogScroll();
    const records=readBookings(); if(records===null){errorBox('저장된 내역을 읽을 수 없어 예매를 진행할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.');return;}
    setStep(2);const m=movies.find(m=>m.id===booking.movieId);const occupied=occupiedSeats(records);
    booking.seats=booking.seats.filter(s=>!occupied.has(s));const body=$('#booking-body').empty();
    body.append($('<div class="booking-summary">').append($text('strong',m.title),$text('span',dateLabel(booking.date)+' '+booking.time+' · '+booking.theater)));
    body.append($('<div class="person-row">').append($text('span','관람 인원 · 최대 6명'),$('<div class="counter">').append($text('button','−').attr({id:'less-people','aria-label':'관람 인원 줄이기'}).prop('disabled',booking.people<=1),$text('output',booking.people).attr({'id':'people','aria-live':'polite'}),$text('button','+').attr({id:'more-people','aria-label':'관람 인원 늘리기'}).prop('disabled',booking.people>=6))));
    body.append($text('div','SCREEN','screen'));
    const grid=$('<div class="seats" role="group" aria-label="좌석 선택">');
    'ABCDEF'.split('').forEach(row=>{grid.append($text('span',row,'row-label'));for(let col=1;col<=10;col++){const seat=row+col;grid.append($text('button',seat,'seat').attr({'data-seat':seat,'aria-label':seat+(occupied.has(seat)?' 예매 불가':' 좌석'),'aria-pressed':String(booking.seats.includes(seat))}).prop('disabled',occupied.has(seat)).toggleClass('selected',booking.seats.includes(seat)));}});body.append(grid);
    body.append($('<div class="seat-legend">').append($('<span>').append($('<i>'),'선택 가능'),$('<span>').append($('<i class="purple">'),'선택한 좌석'),$('<span>').append($('<i class="gray">'),'예매 불가')),$text('p','선택 좌석: '+(booking.seats.join(', ')||'좌석을 선택해 주세요'),'selection-info').attr({id:'selected-seats','aria-live':'polite'}));
    body.append($('<div class="booking-actions">').append($text('button','이전','button secondary').attr('id','back-schedule'),$('<div>').append($text('div','총 예매 금액','booking-caption'),$text('div',won(booking.people*PRICE),'price')),$text('button','예매 확정','button primary').attr('id','confirm-booking')),$text('p','예매 불가 좌석에는 시연용 샘플 좌석과 이 브라우저의 기존 예매가 포함됩니다.','booking-caption'));
  }
  $('#booking-body').on('click','#back-schedule',renderSchedule);
  $('#booking-body').on('click','#less-people, #more-people',function(){const delta=this.id==='more-people'?1:-1;booking.people=Math.max(1,Math.min(6,booking.people+delta));booking.seats=[];renderSeats();toast('관람 인원이 변경되어 좌석 선택을 초기화했어요.');});
  $('#booking-body').on('click','.seat',function(){const seat=$(this).attr('data-seat');const index=booking.seats.indexOf(seat);$('#booking-error').remove();if(index>=0)booking.seats.splice(index,1);else if(booking.seats.length<booking.people)booking.seats.push(seat);else {toast('관람 인원만큼 좌석을 선택했어요. 다른 좌석을 고르려면 선택을 해제해 주세요.');return;}$(this).toggleClass('selected',booking.seats.includes(seat)).attr('aria-pressed',String(booking.seats.includes(seat)));$('#selected-seats').text('선택 좌석: '+(booking.seats.join(', ')||'좌석을 선택해 주세요'));});
  $('#booking-body').on('click','#confirm-booking',function(){
    if(!booking||booking.seats.length!==booking.people){errorBox('관람 인원 '+booking.people+'명에 맞게 좌석을 선택해 주세요.');return;}
    if(booking.date<dateKey(1)||booking.date>dateKey(7)){errorBox('상영 날짜가 변경되었어요. 이전 단계에서 날짜를 다시 선택해 주세요.');return;}
    const records=readBookings();if(records===null){errorBox('예매 내역을 읽을 수 없어 저장하지 못했어요.');return;}
    const occupied=occupiedSeats(records);if(booking.seats.some(s=>occupied.has(s))){renderSeats();errorBox('이미 예매된 좌석이 있어요. 좌석을 다시 선택해 주세요.');return;}
    const m=movies.find(m=>m.id===booking.movieId);
    const record={id:'S27-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase(),movieId:m.id,title:m.title,date:booking.date,time:booking.time,theater:booking.theater,seats:[...booking.seats].sort((a,b)=>a[0].localeCompare(b[0])||Number(a.slice(1))-Number(b.slice(1))),total:booking.people*PRICE,createdAt:new Date().toISOString()};
    if(!saveBookings([...records,record]))return;
    updateCount();renderSuccess(record);
  });
  function ticket(record){
    const card=$('<div class="ticket">').append($text('h3',record.title));const dl=$('<dl>');
    [['상영 일시',dateLabel(record.date)+' '+record.time],['상영관',record.theater],['인원 · 좌석',record.seats.length+'명 · '+record.seats.join(', ')],['예매 금액',won(record.total)]].forEach(([k,v])=>dl.append($text('dt',k),$text('dd',v)));
    return card.append(dl,$('<div class="ticket-id">').append($text('span','SCENE 27 · DEMO TICKET'),$text('span',record.id)));
  }
  function renderSuccess(record){resetDialogScroll();setStep(3);$('#booking-body').empty().append($('<div class="success">').append($text('div','✓','success-mark'),$text('h3','당신의 자리가 준비됐어요'),$text('p','예매 내역에서 티켓을 다시 확인할 수 있습니다.'),ticket(record),$text('button','나의 예매 보기','button primary show-history'),$text('p','체험용 예매로 실제 결제 및 예약은 발생하지 않습니다.')));}
  function renderHistory(){
    const records=readBookings();const body=$('#history-body').empty();
    if(records===null){body.append($('<div class="empty-state">').append($text('h2','예매 내역을 읽지 못했어요'),$text('p','브라우저 저장 공간 설정을 확인해 주세요.')));return;}
    if(!records.length){body.append($('<div class="empty-state">').append($text('h2','아직 예매한 영화가 없어요'),$text('p','마음에 드는 영화와 나만의 자리를 골라보세요.'),$text('button','영화 예매하기','button primary history-book')));return;}
    [...records].reverse().forEach(r=>{
      const card=$('<article class="history-card">').append($text('h3',r.title),$text('p',dateLabel(r.date)+' '+r.time+' · '+r.theater),$text('p',r.seats.length+'명 · '+r.seats.join(', ')+' · '+won(r.total)));
      card.append($('<div class="history-bottom">').append($text('small',r.id),$text('button','예매 취소','cancel-button').attr('data-cancel',r.id)));body.append(card);
    });
  }
  function openHistory(){renderHistory();showDialog('history-dialog');}
  $('#my-bookings').on('click',openHistory);$(document).on('click','.show-history',openHistory);$('#history-body').on('click','.history-book',()=>openBooking());
  $('#history-body').on('click','.cancel-button',function(){
    $('.cancel-confirm').remove();const id=$(this).attr('data-cancel');
    $(this).closest('.history-card').append($('<div class="cancel-confirm" role="alert">').append($text('div','이 예매를 취소할까요? 취소한 좌석은 다시 선택할 수 있습니다.'),$('<div class="choice-row">').append($text('button','예매 유지','choice keep-ticket'),$text('button','취소 확정','choice final-cancel').attr('data-id',id))).hide().slideDown(180));
  });
  $('#history-body').on('click','.keep-ticket',function(){$(this).closest('.cancel-confirm').slideUp(150,function(){$(this).remove();});});
  $('#history-body').on('click','.final-cancel',function(){const id=$(this).attr('data-id');const records=readBookings();if(records&&saveBookings(records.filter(r=>r.id!==id))){updateCount();renderHistory();toast('예매가 취소되었습니다.');}});
  $('#autoplay').on('click',function(){if(!heroSwiper)return;if(heroSwiper.autoplay.running){heroSwiper.autoplay.stop();$(this).text('▶').attr('aria-label','추천 영화 자동 재생 시작');}else{heroSwiper.autoplay.start();$(this).text('Ⅱ').attr('aria-label','추천 영화 자동 재생 일시 정지');}});
  window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){updateCount();if(document.getElementById('history-dialog').open)renderHistory();}});
  updateCount();loadMovies();
});
