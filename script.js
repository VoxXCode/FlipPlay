const DEFAULT_COVER_IMAGE = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-qQTzQnEJJ3oB.jpg';

let appData = null;
let apiLoadError = null;

function getInitials(name) {
    if (!name) return 'U';
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
}

function renderNavigationAuth() {
    const token = getToken();
    const role = getUserRole();
    const user = getUserData();

    const guestEl = document.getElementById('nav-auth-guest');
    const userEl = document.getElementById('nav-auth-user');
    const studioMenuEl = document.getElementById('creator-studio-menu');
    const avatarImgEl = document.getElementById('nav-avatar-img');
    const avatarInitialsEl = document.getElementById('nav-avatar-initials');
    const dropdownNameEl = document.getElementById('nav-dropdown-name');
    const dropdownEmailEl = document.getElementById('nav-dropdown-email');
    const dropdownRoleEl = document.getElementById('nav-dropdown-role');

    const mobileGuestEl = document.getElementById('mobile-auth-guest');
    const mobileUserEl = document.getElementById('mobile-auth-user');
    const mobileStudioEl = document.getElementById('mobile-creator-studio-menu');

    if (token) {
        guestEl?.classList.add('hidden');
        userEl?.classList.remove('hidden');
        userEl?.classList.add('flex');

        mobileGuestEl?.classList.add('hidden');
        mobileUserEl?.classList.remove('hidden');
        mobileUserEl?.classList.add('flex');

        const displayName = user?.name || 'Pengguna';
        if (dropdownNameEl) dropdownNameEl.textContent = displayName;
        if (dropdownEmailEl) dropdownEmailEl.textContent = user?.email || '';
        if (dropdownRoleEl) dropdownRoleEl.textContent = role || 'user';

        if (avatarImgEl && avatarInitialsEl) {
            if (user?.avatar) {
                avatarImgEl.src = user.avatar;
                avatarImgEl.classList.remove('hidden');
                avatarInitialsEl.classList.add('hidden');
                avatarImgEl.onerror = () => {
                    avatarImgEl.classList.add('hidden');
                    avatarInitialsEl.textContent = getInitials(displayName);
                    avatarInitialsEl.classList.remove('hidden');
                };
            } else {
                avatarImgEl.classList.add('hidden');
                avatarInitialsEl.textContent = getInitials(displayName);
                avatarInitialsEl.classList.remove('hidden');
            }
        }

        if (role === 'creator') {
            studioMenuEl?.classList.remove('hidden');
            studioMenuEl?.classList.add('inline-flex');
            mobileStudioEl?.classList.remove('hidden');
        } else {
            studioMenuEl?.classList.add('hidden');
            studioMenuEl?.classList.remove('inline-flex');
            mobileStudioEl?.classList.add('hidden');
        }
    } else {
        guestEl?.classList.remove('hidden');
        userEl?.classList.add('hidden');
        userEl?.classList.remove('flex');
        studioMenuEl?.classList.add('hidden');
        studioMenuEl?.classList.remove('inline-flex');

        mobileGuestEl?.classList.remove('hidden');
        mobileUserEl?.classList.add('hidden');
        mobileUserEl?.classList.remove('flex');
        mobileStudioEl?.classList.add('hidden');
    }
}

const navAvatarBtn = document.getElementById('nav-avatar-btn');
const navProfileDropdown = document.getElementById('nav-profile-dropdown');
const navProfileWrapper = document.getElementById('nav-profile-wrapper');

function toggleProfileDropdown(open) {
    if (!navProfileDropdown || !navAvatarBtn) return;
    const shouldOpen = typeof open === 'boolean' ? open : navProfileDropdown.classList.contains('hidden');
    navProfileDropdown.classList.toggle('hidden', !shouldOpen);
    navAvatarBtn.setAttribute('aria-expanded', String(shouldOpen));
}

navAvatarBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleProfileDropdown();
});

document.addEventListener('click', (e) => {
    if (navProfileWrapper && !navProfileWrapper.contains(e.target)) {
        toggleProfileDropdown(false);
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggleProfileDropdown(false);
});

document.getElementById('btn-nav-logout')?.addEventListener('click', () => {
    if (typeof logoutUser === 'function') logoutUser();
});
document.getElementById('mobile-btn-logout')?.addEventListener('click', () => {
    if (typeof logoutUser === 'function') logoutUser();
});

function normalizeApiMedia(item) {
    const cover = item.file_url || item.image || DEFAULT_COVER_IMAGE;
    const rawType = item.type || 'TV';
    const isManga = ['Manga', 'Manhwa', 'Manhua'].includes(rawType);
    const genreList = item.genre
        ? String(item.genre).split(',').map(g => g.trim()).filter(Boolean)
        : ['Action', 'Adventure'];

    return {
        id: item.id,
        title: item.title,
        image: cover,
        file_url: item.file_url || null,
        images: { jpg: { large_image_url: cover } },
        format: rawType,
        type: isManga ? 'Manga' : 'Anime',
        score: Number(item.score || 8.0),
        year: Number(item.year || 2023),
        synopsis: item.synopsis || '',
        genre: genreList,
        status: 'ongoing',
        aura: [],
        rawViews: Math.round(Number(item.score || 8.0) * 100000),
        views: `${(Number(item.score || 8.0) * 0.4).toFixed(1)}M`,
        latestRelease: isManga ? 'CH.1' : 'EP.1',
        episodes: isManga ? null : 12,
        chapters: isManga ? 24 : null,
        up: Boolean(item.file_url),
    };
}

async function loadAppData(forceRefresh = false) {
    if (appData && !forceRefresh) return appData;

    apiLoadError = null;
    try {
        const result = await apiFetch('/media?per_page=100');
        const catalog = (result.data || []).map(normalizeApiMedia);

        const animeItems = catalog.filter(i => i.type === 'Anime');
        const mangaItems = catalog.filter(i => i.type === 'Manga');
        const bannerItems = catalog.filter(i => i.synopsis && i.synopsis.trim().length > 0).slice(0, 5);

        appData = {
            banner: bannerItems.length > 0 ? bannerItems : catalog.slice(0, 5),
            updateTerbaru: {
                anime: animeItems.slice(0, 5),
                manga: mangaItems.slice(0, 5),
            },
            rekomendasi: {
                anime: [...animeItems].sort((a, b) => b.score - a.score),
                manga: [...mangaItems].sort((a, b) => b.score - a.score),
            },
            catalog,
        };
    } catch (error) {
        apiLoadError = error.message || 'Gagal mengambil data dari REST API Laravel.';
        appData = null;
    }

    return appData;
}

const menuBtn = document.getElementById('menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
if (menuBtn && mobileMenu) {
    const setMobileMenu = (open) => {
        mobileMenu.classList.toggle('hidden', !open);
        mobileMenu.classList.toggle('flex', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        const icon = menuBtn.querySelector('i');
        if (icon) {
            icon.classList.toggle('fa-bars', !open);
            icon.classList.toggle('fa-xmark', open);
        }
    };

    menuBtn.addEventListener('click', () => {
        setMobileMenu(mobileMenu.classList.contains('hidden'));
    });

    mobileMenu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setMobileMenu(false));
    });
}

function renderLoadingSkeleton(count = 5) {
    return Array.from({ length: count }).map(() => `
        <div class="flex flex-col animate-pulse">
            <div class="relative w-full aspect-[2/3] rounded-xl bg-slate-800/80 border border-white/5 overflow-hidden flex items-center justify-center">
                <i class="fa-regular fa-image text-slate-700 text-3xl"></i>
            </div>
            <div class="flex flex-col gap-1.5 mt-2.5">
                <div class="h-8 bg-slate-800/80 rounded-lg border border-white/5"></div>
                <div class="h-8 bg-slate-800/80 rounded-lg border border-white/5"></div>
            </div>
        </div>
    `).join('');
}

function renderErrorMessage(message, retryFnName = 'reloadAllSections') {
    return `
        <div class="col-span-full w-full min-h-[260px] p-8 md:p-10 bg-slate-900 border border-white/5 rounded-2xl flex flex-col items-center justify-center text-center shadow-xl">
            <div class="w-12 h-12 bg-red-500/10 text-red-400 border border-red-500/20 rounded-full flex items-center justify-center mb-3 text-xl">
                <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h3 class="text-base font-bold text-white mb-2">Pengambilan Data Gagal</h3>
            <p class="text-xs text-slate-400 mb-5 max-w-md leading-relaxed">${escapeHtml(message)}</p>
            <button type="button" onclick="${retryFnName}()" class="bg-[#ff7a40] hover:bg-[#ff8e5c] text-white text-xs font-bold px-5 py-2.5 rounded-full transition inline-flex items-center gap-2 cursor-pointer">
                <i class="fa-solid fa-rotate-right"></i>
                <span>Coba Lagi</span>
            </button>
        </div>
    `;
}

function createCardHtml(item, type, isUpdate = false) {
    const imageUrl = escapeHtml(item.image || DEFAULT_COVER_IMAGE);
    const titleSafe = escapeHtml(item.title);
    const scoreText = item.score ? Number(item.score).toFixed(1) : '8.0';
    const typeText = escapeHtml(item.format || (type === 'anime' ? 'TV' : 'Manga'));
    const itemStatus = 'Ongoing';
    const epOrChapter = type === 'anime' ? 'Streaming' : 'Baca';
    const metaInfo = item.year ? `${item.year}` : '2024';
    const viewsCount = item.views || 'Populer';

    return `
        <article class="flex flex-col group cursor-pointer" data-media-id="${item.id}">
            <div class="relative w-full aspect-[2/3] rounded-xl overflow-hidden border border-white/5 group-hover:border-orange-500/50 transition shadow-lg bg-slate-950">
                <img src="${imageUrl}" alt="${titleSafe}" loading="lazy" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" onerror="this.onerror=null; this.src='${DEFAULT_COVER_IMAGE}'">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-70 transition duration-500"></div>

                <div class="absolute top-2 left-2 bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-sm flex items-center gap-1 border border-white/10">
                    <i class="fa-solid fa-star text-orange-400"></i> ${scoreText}
                    <span class="bg-orange-500/20 text-orange-400 px-1 rounded ml-1 text-[9px] font-medium">${typeText}</span>
                    ${isUpdate ? '<span class="bg-red-500 text-white px-1 rounded ml-1 text-[8px] font-bold">UP</span>' : ''}
                </div>

                <div class="absolute bottom-4 left-3 right-3 text-center">
                    <h3 class="text-sm font-bold text-white leading-tight group-hover:text-orange-400 transition drop-shadow-md line-clamp-2" title="${titleSafe}">
                        ${titleSafe}
                    </h3>
                </div>
            </div>

            <div class="flex flex-col gap-1.5 mt-2.5">
                <div class="flex items-center justify-between bg-slate-900 hover:bg-slate-800 border border-white/5 px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:text-orange-400 transition">
                    <span class="font-medium">${epOrChapter}</span>
                    <span class="text-[11px] text-slate-400">${itemStatus}</span>
                </div>
                <div class="flex items-center justify-between bg-slate-900 hover:bg-slate-800 border border-white/5 px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:text-orange-400 transition">
                    <span class="font-medium text-orange-400/90"><i class="fa-solid fa-fire text-[10px] mr-1"></i>${viewsCount}</span>
                    <span class="text-[11px] text-slate-400">${metaInfo}</span>
                </div>
            </div>
        </article>
    `;
}

function renderCards(items, type, isUpdate = false) {
    const validItems = items.filter(item => Boolean(item && item.title));
    return validItems.map(item => createCardHtml(item, type, isUpdate)).join('');
}

let currentUpdateCategory = 'anime';
let isFetchingUpdate = false;

async function fetchUpdateTerbaruData(type = 'anime') {
    const grid = document.getElementById('update-terbaru-grid');
    if (!grid) return;

    grid.innerHTML = renderLoadingSkeleton(5);
    isFetchingUpdate = true;

    try {
        await loadAppData();
        if (apiLoadError || !appData) {
            grid.innerHTML = renderErrorMessage(apiLoadError || 'Server API tidak merespons.');
            return;
        }
        const items = appData.updateTerbaru[type] || [];
        if (items.length === 0) {
            grid.innerHTML = '<div class="col-span-full py-10 text-center text-sm text-slate-500">Belum ada konten di kategori ini.</div>';
            return;
        }
        grid.innerHTML = renderCards(items.slice(0, 5), type, true);
    } finally {
        isFetchingUpdate = false;
    }
}

const updateFilterButtons = document.querySelectorAll('#update-kategori-filter .update-kategori-btn');
updateFilterButtons.forEach(button => {
    button.addEventListener('click', () => {
        const selectedType = button.getAttribute('data-type');
        if (!selectedType || (selectedType === currentUpdateCategory && !isFetchingUpdate)) return;

        currentUpdateCategory = selectedType;
        updateFilterButtons.forEach(b => {
            b.className = 'update-kategori-btn bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-4 md:px-6 py-2 rounded-lg text-sm font-semibold transition cursor-pointer';
        });
        button.className = 'update-kategori-btn bg-orange-600 text-white px-4 md:px-6 py-2 rounded-lg text-sm font-semibold transition cursor-pointer';

        fetchUpdateTerbaruData(currentUpdateCategory);
    });
});

let currentCategory = 'anime';
let currentPage = 1;
let isFetching = false;

async function fetchJikanData(type = 'anime', page = 1, append = false) {
    const grid = document.getElementById('rekomendasi-grid');
    const loadMoreBtn = document.getElementById('btn-load-more');
    if (!grid) return;

    if (!append) {
        grid.innerHTML = renderLoadingSkeleton(10);
    } else if (loadMoreBtn) {
        loadMoreBtn.disabled = true;
        loadMoreBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-xs"></i><span>Memuat...</span>';
    }

    isFetching = true;

    try {
        await loadAppData();
        if (apiLoadError || !appData) {
            if (!append) grid.innerHTML = renderErrorMessage(apiLoadError || 'Server API tidak merespons.');
            return;
        }

        const allItems = appData.rekomendasi[type] || [];
        const itemsPerPage = 10;
        const startIndex = (page - 1) * itemsPerPage;
        const items = allItems.slice(startIndex, startIndex + itemsPerPage);

        if (items.length === 0 && append) {
            if (loadMoreBtn) {
                loadMoreBtn.disabled = true;
                loadMoreBtn.innerHTML = '<i class="fa-solid fa-check text-xs"></i><span>Semua Konten Telah Dimuat</span>';
            }
            return;
        }

        const cardsMarkup = renderCards(items, type, false);
        if (append) {
            grid.insertAdjacentHTML('beforeend', cardsMarkup);
        } else {
            grid.innerHTML = cardsMarkup || '<div class="col-span-full py-10 text-center text-sm text-slate-500">Belum ada rekomendasi.</div>';
        }

        if (loadMoreBtn) {
            const hasMore = startIndex + itemsPerPage < allItems.length;
            loadMoreBtn.disabled = !hasMore;
            loadMoreBtn.innerHTML = hasMore
                ? '<i class="fa-solid fa-arrows-rotate text-xs"></i><span>Muat Lebih Banyak</span>'
                : '<i class="fa-solid fa-check text-xs"></i><span>Semua Konten Telah Dimuat</span>';
        }
    } finally {
        isFetching = false;
    }
}

const filterButtons = document.querySelectorAll('#kategori-filter .kategori-btn');
filterButtons.forEach(button => {
    button.addEventListener('click', () => {
        const selectedType = button.getAttribute('data-type');
        if (!selectedType || (selectedType === currentCategory && !isFetching)) return;

        currentCategory = selectedType;
        currentPage = 1;
        filterButtons.forEach(b => {
            b.className = 'kategori-btn bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-4 md:px-6 py-2 rounded-lg text-sm font-semibold transition cursor-pointer';
        });
        button.className = 'kategori-btn bg-orange-600 text-white px-4 md:px-6 py-2 rounded-lg text-sm font-semibold transition cursor-pointer';

        fetchJikanData(currentCategory, currentPage, false);
    });
});

document.getElementById('btn-load-more')?.addEventListener('click', () => {
    if (isFetching) return;
    currentPage++;
    fetchJikanData(currentCategory, currentPage, true);
});

function renderBannerSkeleton() {
    return `
        <div class="w-full h-full p-6 md:p-10 flex flex-col justify-center animate-pulse relative bg-slate-900">
            <div class="h-8 md:h-10 bg-slate-800/80 rounded-xl w-3/4 mb-4 border border-white/5"></div>
            <div class="flex gap-2 mb-6">
                <div class="h-6 w-14 bg-slate-800/80 rounded-md"></div>
                <div class="h-6 w-12 bg-slate-800/80 rounded-md"></div>
                <div class="h-6 w-16 bg-slate-800/80 rounded-md"></div>
            </div>
            <div class="h-4 bg-slate-800/80 rounded w-full mb-2"></div>
            <div class="h-4 bg-slate-800/80 rounded w-5/6 mb-2"></div>
            <div class="h-4 bg-slate-800/80 rounded w-2/3"></div>
        </div>
    `;
}

function renderBannerError(message) {
    return `
        <div class="w-full h-full p-6 md:p-10 flex flex-col items-center justify-center text-center relative z-10">
            <div class="w-12 h-12 bg-red-500/10 text-red-400 border border-red-500/20 rounded-full flex items-center justify-center mb-3 text-xl">
                <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h3 class="text-base font-bold text-white mb-2">Gagal Memuat Featured Banner</h3>
            <p class="text-xs text-slate-400 mb-5 max-w-md leading-relaxed">${escapeHtml(message)}</p>
            <button type="button" onclick="reloadAllSections()" class="bg-[#ff7a40] hover:bg-[#ff8e5c] text-white text-xs font-bold px-5 py-2.5 rounded-full transition inline-flex items-center gap-2 cursor-pointer">
                <i class="fa-solid fa-rotate-right"></i>
                <span>Coba Lagi</span>
            </button>
        </div>
    `;
}

function createBannerHtml(anime) {
    const imageUrl = escapeHtml(anime.image || DEFAULT_COVER_IMAGE);
    const titleSafe = escapeHtml(anime.title);
    const scoreText = anime.score ? Number(anime.score).toFixed(1) : '8.5';
    const typeText = escapeHtml(anime.format || 'TV');
    const yearText = anime.year ? `${anime.year}` : 'Top';
    const synopsisRaw = anime.synopsis || 'Saksikan kisah petualangan luar biasa dalam serial animasi terpopuler ini.';
    const synopsisText = escapeHtml(synopsisRaw.length > 210 ? synopsisRaw.slice(0, 210) + '...' : synopsisRaw);

    return `
        <div class="absolute inset-0">
            <img src="${imageUrl}" referrerpolicy="no-referrer" class="w-full h-full object-cover opacity-35 mix-blend-luminosity group-hover:scale-105 transition duration-700" alt="${titleSafe}" onerror="this.onerror=null; this.src='${DEFAULT_COVER_IMAGE}'">
            <div class="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-transparent"></div>
            <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-orange-900/20 via-transparent to-transparent opacity-50 mix-blend-color"></div>
        </div>

        <div class="relative z-10 w-full md:w-3/4 lg:w-2/3 p-6 md:p-10 flex flex-col justify-center h-full" data-media-id="${anime.id}">
            <h2 class="text-2xl md:text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-4 group-hover:text-orange-400 transition drop-shadow-md line-clamp-2" title="${titleSafe}">
                ${titleSafe}
            </h2>

            <div class="flex items-center gap-2 mb-5">
                <span class="text-orange-500 font-extrabold text-sm flex items-center gap-1 drop-shadow"><i class="fa-solid fa-star"></i> ${scoreText}</span>
                <span class="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">${typeText}</span>
                <span class="bg-[#ff4d4f] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">Popular</span>
                <span class="bg-slate-800 text-slate-300 text-[10px] font-bold px-2 py-0.5 rounded border border-white/10">${yearText}</span>
            </div>

            <p class="text-slate-300 text-sm md:text-base line-clamp-3 leading-relaxed">
                ${synopsisText}
            </p>
        </div>
    `;
}

function renderBannerDots(total, activeIndex) {
    return Array.from({ length: total }).map((_, i) => {
        const isActive = i === activeIndex;
        return isActive
            ? `<div class="w-2.5 h-2.5 rounded-full bg-slate-600 ring-2 ring-orange-500 ring-offset-4 ring-offset-slate-950 cursor-pointer" data-slide="${i}"></div>`
            : `<div class="w-1.5 h-1.5 rounded-full bg-slate-600 cursor-pointer hover:bg-slate-400 transition" data-slide="${i}"></div>`;
    }).join('');
}

let featuredBannerData = [];
let currentBannerIndex = 0;
let bannerTimer = null;

function updateBannerDisplay() {
    const bannerCard = document.getElementById('featured-banner-card');
    const bannerDots = document.getElementById('banner-dots');
    if (!bannerCard || featuredBannerData.length === 0) return;

    bannerCard.innerHTML = createBannerHtml(featuredBannerData[currentBannerIndex]);
    if (bannerDots) {
        bannerDots.innerHTML = renderBannerDots(featuredBannerData.length, currentBannerIndex);
        bannerDots.querySelectorAll('[data-slide]').forEach(dot => {
            dot.addEventListener('click', () => {
                currentBannerIndex = parseInt(dot.getAttribute('data-slide'), 10);
                updateBannerDisplay();
                resetBannerTimer();
            });
        });
    }
}

function resetBannerTimer() {
    if (bannerTimer) clearInterval(bannerTimer);
    bannerTimer = setInterval(() => {
        if (featuredBannerData.length > 1) {
            currentBannerIndex = (currentBannerIndex + 1) % featuredBannerData.length;
            updateBannerDisplay();
        }
    }, 6000);
}

async function fetchFeaturedBanner() {
    const bannerCard = document.getElementById('featured-banner-card');
    if (!bannerCard) return;

    bannerCard.innerHTML = renderBannerSkeleton();

    await loadAppData();
    if (apiLoadError || !appData) {
        bannerCard.innerHTML = renderBannerError(apiLoadError || 'Pastikan Laravel backend berjalan di http://127.0.0.1:8000');
        return;
    }

    const items = appData.banner || [];
    if (items.length === 0) {
        bannerCard.innerHTML = renderBannerError('Belum ada konten tersedia di database.');
        return;
    }

    featuredBannerData = items;
    currentBannerIndex = 0;
    updateBannerDisplay();
    resetBannerTimer();
}

document.getElementById('banner-prev-btn')?.addEventListener('click', () => {
    if (featuredBannerData.length === 0) return;
    currentBannerIndex = (currentBannerIndex - 1 + featuredBannerData.length) % featuredBannerData.length;
    updateBannerDisplay();
    resetBannerTimer();
});

document.getElementById('banner-next-btn')?.addEventListener('click', () => {
    if (featuredBannerData.length === 0) return;
    currentBannerIndex = (currentBannerIndex + 1) % featuredBannerData.length;
    updateBannerDisplay();
    resetBannerTimer();
});

let isDiscoveryInitialized = false;
let refreshDiscoveryView = null;

function initDiscoverySection() {
    if (isDiscoveryInitialized && typeof refreshDiscoveryView === 'function') {
        refreshDiscoveryView();
        return;
    }
    isDiscoveryInitialized = true;

    const allGenres = [
        'Action', 'Adaptation', 'Adult', 'Adventure', 'Comedy', 'Cooking', 'Crime',
        'Demon', 'Demons', 'Drama', 'Fantasy', 'Historical', 'Isekai', 'Magic',
        'Martial Arts', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life',
        'Supernatural', 'Thriller'
    ];

    let currentAura = 'all';
    let currentSearchQuery = '';
    let selectedGenres = [];
    let currentFormat = 'all';
    let currentType = 'all';
    let currentStatus = 'all';
    let currentSort = 'terbaru';
    let sortAscending = false;
    let currentViewMode = 'grid';
    let genreInclusionMode = 'or';
    let genreExclusionMode = 'or';
    let discoveryCurrentPage = 1;
    const itemsPerPage = 20;

    const gridContainer = document.getElementById('discovery-grid');
    const searchInput = document.getElementById('unified-search-input');
    const clearSearchBtn = document.getElementById('btn-clear-unified-search');
    const genreContainer = document.getElementById('genre-pills-container');
    const genreSearchInput = document.getElementById('genre-search-input');
    const countEl = document.getElementById('discovery-item-count');
    const emptyState = document.getElementById('discovery-empty-state');
    const activeFilterBadges = document.getElementById('active-filter-badges');
    const quickResetBtn = document.getElementById('btn-quick-reset');
    const paginationEl = document.getElementById('discovery-pagination');

    if (!gridContainer) return;

    function getCatalogData() {
        return appData?.catalog || [];
    }

    function renderGenrePills(filterText = '') {
        if (!genreContainer) return;
        const filter = filterText.toLowerCase().trim();
        const filtered = allGenres.filter(g => g.toLowerCase().includes(filter));

        genreContainer.innerHTML = filtered.map(genre => {
            const isSelected = selectedGenres.includes(genre);
            const activeClasses = isSelected
                ? 'bg-orange-600 text-white border-orange-500 shadow-sm'
                : 'bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white border-white/5';
            return `
                <button type="button" data-genre="${escapeHtml(genre)}" class="genre-pill-btn text-[11px] font-medium px-2.5 py-1 rounded-md border transition cursor-pointer ${activeClasses}">
                    ${escapeHtml(genre)}
                </button>
            `;
        }).join('');

        genreContainer.querySelectorAll('.genre-pill-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const g = btn.getAttribute('data-genre');
                if (selectedGenres.includes(g)) {
                    selectedGenres = selectedGenres.filter(item => item !== g);
                } else {
                    selectedGenres.push(g);
                }
                discoveryCurrentPage = 1;
                renderGenrePills(genreSearchInput ? genreSearchInput.value : '');
                filterAndRender();
            });
        });
    }

    function createDiscoveryCard(item) {
        const imageUrl = escapeHtml(item.image || DEFAULT_COVER_IMAGE);
        const titleSafe = escapeHtml(item.title);
        const scoreText = item.score ? Number(item.score).toFixed(1) : '8.0';
        const typeText = escapeHtml(item.format || 'TV');
        const itemStatus = 'Ongoing';
        const epOrChapter = item.type === 'Anime' ? 'Streaming' : 'Baca';
        const metaInfo = item.year ? `${item.year}` : '2023';
        const viewsCount = item.views || '1.0M';

        return `
            <article class="flex flex-col group cursor-pointer" data-media-id="${item.id}">
                <div class="relative w-full aspect-[2/3] rounded-xl overflow-hidden border border-white/5 group-hover:border-orange-500/50 transition shadow-lg bg-slate-950">
                    <img src="${imageUrl}" alt="${titleSafe}" loading="lazy" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" onerror="this.onerror=null; this.src='${DEFAULT_COVER_IMAGE}'">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-70 transition duration-500"></div>

                    <div class="absolute top-2 left-2 bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-sm flex items-center gap-1 border border-white/10">
                        <i class="fa-solid fa-star text-orange-400"></i> ${scoreText}
                        <span class="bg-orange-500/20 text-orange-400 px-1 rounded ml-1 text-[9px] font-medium">${typeText}</span>
                        ${item.up ? '<span class="bg-emerald-500 text-white px-1 rounded ml-1 text-[8px] font-bold">NEW</span>' : ''}
                    </div>

                    <div class="absolute bottom-4 left-3 right-3 text-center">
                        <h3 class="text-sm font-bold text-white leading-tight group-hover:text-orange-400 transition drop-shadow-md line-clamp-2" title="${titleSafe}">
                            ${titleSafe}
                        </h3>
                    </div>
                </div>

                <div class="flex flex-col gap-1.5 mt-2.5">
                    <div class="flex items-center justify-between bg-slate-900 hover:bg-slate-800 border border-white/5 px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:text-orange-400 transition">
                        <span class="font-medium">${epOrChapter}</span>
                        <span class="text-[11px] text-slate-400">${itemStatus}</span>
                    </div>
                    <div class="flex items-center justify-between bg-slate-900 hover:bg-slate-800 border border-white/5 px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:text-orange-400 transition">
                        <span class="font-medium text-orange-400/90"><i class="fa-solid fa-fire text-[10px] mr-1"></i>${viewsCount}</span>
                        <span class="text-[11px] text-slate-400">${metaInfo}</span>
                    </div>
                </div>
            </article>
        `;
    }

    function filterAndRender() {
        if (apiLoadError || !appData) {
            if (countEl) countEl.textContent = '0';
            if (emptyState) emptyState.classList.add('hidden');
            if (paginationEl) paginationEl.classList.add('hidden');
            gridContainer.innerHTML = renderErrorMessage(apiLoadError || 'Gagal mengambil data katalog dari backend API.');
            return;
        }

        let items = getCatalogData().slice();

        if (currentSearchQuery.trim()) {
            const q = currentSearchQuery.toLowerCase().trim();
            items = items.filter(item => item.title.toLowerCase().includes(q));
        }

        if (currentAura !== 'all') {
            items = items.filter(item => Array.isArray(item.aura) && item.aura.includes(currentAura));
        }

        if (selectedGenres.length > 0) {
            if (genreInclusionMode === 'and') {
                items = items.filter(item => selectedGenres.every(g => item.genre.includes(g)));
            } else {
                items = items.filter(item => selectedGenres.some(g => item.genre.includes(g)));
            }
        }

        if (currentFormat !== 'all') {
            items = items.filter(item => item.format === currentFormat);
        }

        if (currentType !== 'all') {
            items = items.filter(item => item.type === currentType);
        }

        if (currentStatus !== 'all') {
            items = items.filter(item => item.status === currentStatus);
        }

        items.sort((a, b) => {
            let diff = 0;
            if (currentSort === 'populer') {
                diff = (b.rawViews || 0) - (a.rawViews || 0);
            } else if (currentSort === 'rating') {
                diff = (b.score || 0) - (a.score || 0);
            } else if (currentSort === 'bookmark') {
                diff = ((b.score || 0) * (b.rawViews || 1)) - ((a.score || 0) * (a.rawViews || 1));
            } else if (currentSort === 'az') {
                diff = a.title.localeCompare(b.title);
            } else {
                diff = (b.id || 0) - (a.id || 0);
            }
            return sortAscending ? -diff : diff;
        });

        if (countEl) countEl.textContent = items.length;
        renderActiveBadges();

        if (items.length === 0) {
            gridContainer.innerHTML = '';
            if (emptyState) emptyState.classList.remove('hidden');
            if (paginationEl) {
                paginationEl.innerHTML = '';
                paginationEl.classList.add('hidden');
            }
        } else {
            if (emptyState) emptyState.classList.add('hidden');
            gridContainer.className = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6 pb-6 min-h-[400px]';

            const totalPages = Math.ceil(items.length / itemsPerPage) || 1;
            if (discoveryCurrentPage > totalPages) {
                discoveryCurrentPage = 1;
            }
            const startIndex = (discoveryCurrentPage - 1) * itemsPerPage;
            const pageItems = items.slice(startIndex, startIndex + itemsPerPage);

            gridContainer.innerHTML = pageItems.map(item => createDiscoveryCard(item)).join('');
            renderDiscoveryPagination(totalPages, discoveryCurrentPage);
        }
        syncStickyControls();
    }

    function renderDiscoveryPagination(totalPages, activePage) {
        if (!paginationEl) return;

        if (totalPages <= 1) {
            paginationEl.innerHTML = '';
            paginationEl.classList.add('hidden');
            return;
        }

        paginationEl.classList.remove('hidden');
        let html = '';

        const isPrevDisabled = activePage <= 1;
        html += `
            <button type="button"
                class="discovery-page-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs transition border select-none ${
                    isPrevDisabled
                        ? 'border-white/5 bg-slate-950/60 text-slate-600 cursor-not-allowed opacity-40'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:text-orange-400 hover:bg-slate-800 hover:border-orange-500/40 cursor-pointer shadow-sm'
                }"
                data-page="${activePage - 1}"
                ${isPrevDisabled ? 'disabled' : ''}
                aria-label="Halaman sebelumnya">
                <i class="fa-solid fa-chevron-left text-[11px]"></i>
            </button>
        `;

        for (let p = 1; p <= totalPages; p++) {
            const isActive = p === activePage;
            html += `
                <button type="button"
                    class="discovery-page-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold transition border select-none ${
                        isActive
                            ? 'bg-orange-600 border-orange-500 text-white shadow-md shadow-orange-600/30 cursor-default'
                            : 'border-white/10 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-orange-500/40 cursor-pointer shadow-sm'
                    }"
                    data-page="${p}"
                    ${isActive ? 'aria-current="page"' : ''}
                    aria-label="Ke halaman ${p}">
                    ${p}
                </button>
            `;
        }

        const isNextDisabled = activePage >= totalPages;
        html += `
            <button type="button"
                class="discovery-page-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs transition border select-none ${
                    isNextDisabled
                        ? 'border-white/5 bg-slate-950/60 text-slate-600 cursor-not-allowed opacity-40'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:text-orange-400 hover:bg-slate-800 hover:border-orange-500/40 cursor-pointer shadow-sm'
                }"
                data-page="${activePage + 1}"
                ${isNextDisabled ? 'disabled' : ''}
                aria-label="Halaman berikutnya">
                <i class="fa-solid fa-chevron-right text-[11px]"></i>
            </button>
        `;

        paginationEl.innerHTML = html;

        paginationEl.querySelectorAll('.discovery-page-btn:not([disabled])').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetPage = parseInt(btn.getAttribute('data-page'), 10);
                if (targetPage && targetPage !== activePage && targetPage >= 1 && targetPage <= totalPages) {
                    discoveryCurrentPage = targetPage;
                    filterAndRender();
                    const discoverySection = document.getElementById('discovery');
                    if (discoverySection) {
                        const y = discoverySection.getBoundingClientRect().top + window.pageYOffset - 80;
                        window.scrollTo({ top: y, behavior: 'smooth' });
                    }
                    setTimeout(syncStickyControls, 150);
                }
            });
        });
    }

    function renderActiveBadges() {
        if (!activeFilterBadges) return;
        const badges = [];

        if (currentSearchQuery.trim()) {
            badges.push(`
                <span class="inline-flex items-center gap-1 bg-slate-800 text-orange-400 px-2 py-0.5 rounded text-[11px] border border-orange-500/30">
                    <span>"${escapeHtml(currentSearchQuery.trim())}"</span>
                    <i class="fa-solid fa-xmark cursor-pointer hover:text-white" data-clear="search"></i>
                </span>
            `);
        }

        if (currentAura !== 'all') {
            badges.push(`
                <span class="inline-flex items-center gap-1 bg-orange-600/20 text-orange-300 px-2 py-0.5 rounded text-[11px] border border-orange-500/40">
                    <span>${escapeHtml(currentAura)}</span>
                    <i class="fa-solid fa-xmark cursor-pointer hover:text-white" data-clear="aura"></i>
                </span>
            `);
        }

        selectedGenres.forEach(g => {
            badges.push(`
                <span class="inline-flex items-center gap-1 bg-slate-800 text-slate-200 px-2 py-0.5 rounded text-[11px] border border-white/10">
                    <span>${escapeHtml(g)}</span>
                    <i class="fa-solid fa-xmark cursor-pointer hover:text-white" data-clear-genre="${escapeHtml(g)}"></i>
                </span>
            `);
        });

        if (currentFormat !== 'all') {
            badges.push(`
                <span class="inline-flex items-center gap-1 bg-slate-800 text-slate-200 px-2 py-0.5 rounded text-[11px] border border-white/10">
                    <span>Format: ${escapeHtml(currentFormat)}</span>
                    <i class="fa-solid fa-xmark cursor-pointer hover:text-white" data-clear="format"></i>
                </span>
            `);
        }

        activeFilterBadges.innerHTML = badges.join('');

        if (badges.length > 0) {
            quickResetBtn?.classList.remove('hidden');
        } else {
            quickResetBtn?.classList.add('hidden');
        }

        activeFilterBadges.querySelectorAll('[data-clear]').forEach(el => {
            el.addEventListener('click', () => {
                const type = el.getAttribute('data-clear');
                discoveryCurrentPage = 1;
                if (type === 'search') {
                    currentSearchQuery = '';
                    if (searchInput) searchInput.value = '';
                    clearSearchBtn?.classList.add('hidden');
                } else if (type === 'aura') {
                    setAura('all');
                    return;
                } else if (type === 'format') {
                    setFormat('all');
                    return;
                }
                filterAndRender();
            });
        });

        activeFilterBadges.querySelectorAll('[data-clear-genre]').forEach(el => {
            el.addEventListener('click', () => {
                const g = el.getAttribute('data-clear-genre');
                selectedGenres = selectedGenres.filter(item => item !== g);
                discoveryCurrentPage = 1;
                renderGenrePills(genreSearchInput ? genreSearchInput.value : '');
                filterAndRender();
            });
        });
    }

    function setAura(aura) {
        currentAura = aura;
        discoveryCurrentPage = 1;
        document.querySelectorAll('.aura-side-btn').forEach(btn => {
            if (btn.getAttribute('data-aura') === aura) {
                btn.className = 'aura-side-btn active bg-orange-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg border border-orange-500 transition cursor-pointer shadow-sm';
            } else {
                btn.className = 'aura-side-btn bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-medium px-3 py-1.5 rounded-lg border border-white/5 transition cursor-pointer';
            }
        });
        filterAndRender();
    }

    function setFormat(format) {
        currentFormat = format;
        discoveryCurrentPage = 1;
        document.querySelectorAll('.format-btn').forEach(btn => {
            if (btn.getAttribute('data-format') === format) {
                btn.className = 'format-btn active bg-orange-600 text-white text-xs px-2.5 py-1 rounded-md font-semibold cursor-pointer';
            } else {
                btn.className = 'format-btn bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded-md border border-white/5 cursor-pointer';
            }
        });
        filterAndRender();
    }

    function setType(type) {
        currentType = type;
        discoveryCurrentPage = 1;
        document.querySelectorAll('.type-btn').forEach(btn => {
            if (btn.getAttribute('data-type') === type) {
                btn.className = 'type-btn active bg-orange-600 text-white text-xs px-2.5 py-1 rounded-md font-semibold cursor-pointer';
            } else {
                btn.className = 'type-btn bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded-md border border-white/5 cursor-pointer';
            }
        });
        filterAndRender();
    }

    function setStatus(status) {
        currentStatus = status;
        discoveryCurrentPage = 1;
        document.querySelectorAll('.status-btn').forEach(btn => {
            if (btn.getAttribute('data-status') === status) {
                btn.className = 'status-btn active bg-orange-600 text-white text-xs px-2.5 py-1 rounded-md font-semibold cursor-pointer';
            } else {
                btn.className = 'status-btn bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded-md border border-white/5 cursor-pointer';
            }
        });
        filterAndRender();
    }

    function resetAllFilters() {
        discoveryCurrentPage = 1;
        currentSearchQuery = '';
        if (searchInput) searchInput.value = '';
        clearSearchBtn?.classList.add('hidden');
        selectedGenres = [];
        if (genreSearchInput) genreSearchInput.value = '';
        renderGenrePills('');
        currentFormat = 'all';
        currentType = 'all';
        currentStatus = 'all';
        currentSort = 'terbaru';
        sortAscending = false;
        setAura('all');
        setFormat('all');
        setType('all');
        setStatus('all');
        filterAndRender();
    }

    searchInput?.addEventListener('input', (e) => {
        discoveryCurrentPage = 1;
        currentSearchQuery = e.target.value;
        if (currentSearchQuery.trim()) {
            clearSearchBtn?.classList.remove('hidden');
        } else {
            clearSearchBtn?.classList.add('hidden');
        }
        filterAndRender();
    });

    clearSearchBtn?.addEventListener('click', () => {
        discoveryCurrentPage = 1;
        currentSearchQuery = '';
        if (searchInput) searchInput.value = '';
        clearSearchBtn.classList.add('hidden');
        filterAndRender();
    });

    document.querySelectorAll('.aura-side-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const aura = btn.getAttribute('data-aura');
            if (aura) setAura(aura);
        });
    });

    genreSearchInput?.addEventListener('input', (e) => {
        discoveryCurrentPage = 1;
        renderGenrePills(e.target.value);
    });

    document.getElementById('btn-reset-all-filters')?.addEventListener('click', resetAllFilters);
    quickResetBtn?.addEventListener('click', resetAllFilters);
    document.getElementById('btn-empty-reset')?.addEventListener('click', resetAllFilters);

    document.querySelectorAll('.format-btn').forEach(btn => {
        btn.addEventListener('click', () => setFormat(btn.getAttribute('data-format') || 'all'));
    });
    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => setType(btn.getAttribute('data-type') || 'all'));
    });
    document.querySelectorAll('.status-btn').forEach(btn => {
        btn.addEventListener('click', () => setStatus(btn.getAttribute('data-status') || 'all'));
    });

    document.querySelectorAll('.accordion-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const targetEl = document.getElementById(targetId);
            const icon = btn.querySelector('.fa-solid');
            if (!targetEl) return;

            const isHidden = targetEl.classList.contains('hidden');
            if (isHidden) {
                targetEl.classList.remove('hidden');
                icon?.classList.replace('fa-chevron-down', 'fa-chevron-up');
            } else {
                targetEl.classList.add('hidden');
                icon?.classList.replace('fa-chevron-up', 'fa-chevron-down');
            }
        });
    });

    const sortTrigger = document.getElementById('sort-dropdown-trigger');
    const sortMenu = document.getElementById('sort-dropdown-menu');
    const sortLabel = document.getElementById('sort-dropdown-selected-label');
    const sortChevron = document.getElementById('sort-dropdown-chevron');
    const sortOptions = document.querySelectorAll('.sort-option-btn');

    function toggleSortMenu(open) {
        const isHidden = sortMenu?.classList.contains('hidden');
        const shouldOpen = typeof open === 'boolean' ? open : isHidden;
        if (!sortMenu) return;

        if (shouldOpen) {
            sortMenu.classList.remove('hidden');
            sortTrigger?.setAttribute('aria-expanded', 'true');
            sortChevron?.classList.add('rotate-180');
        } else {
            sortMenu.classList.add('hidden');
            sortTrigger?.setAttribute('aria-expanded', 'false');
            sortChevron?.classList.remove('rotate-180');
        }
    }

    sortTrigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSortMenu();
    });

    sortOptions.forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            currentSort = opt.getAttribute('data-value') || 'terbaru';
            if (sortLabel) sortLabel.textContent = opt.getAttribute('data-label') || 'Terbaru';
            discoveryCurrentPage = 1;
            toggleSortMenu(false);
            filterAndRender();
        });
    });

    document.addEventListener('click', (e) => {
        const sortContainer = document.getElementById('custom-sort-dropdown');
        if (sortContainer && !sortContainer.contains(e.target)) toggleSortMenu(false);
    });

    document.getElementById('discovery-sort-order-btn')?.addEventListener('click', () => {
        sortAscending = !sortAscending;
        discoveryCurrentPage = 1;
        const sortIcon = document.getElementById('sort-order-icon');
        if (sortIcon) {
            sortIcon.className = sortAscending ? 'fa-solid fa-arrow-up-wide-short' : 'fa-solid fa-arrow-down-wide-short';
        }
        filterAndRender();
    });

    const sidebarFilterEl = document.getElementById('discovery-sidebar-filter');
    const stickyControlsEl = document.getElementById('discovery-sticky-controls');
    const stickyTopOffset = 72;
    let isSyncTicking = false;

    function syncStickyControls() {
        if (!isSyncTicking) {
            requestAnimationFrame(() => {
                if (sidebarFilterEl && stickyControlsEl && window.innerWidth >= 1024) {
                    const sidebarRect = sidebarFilterEl.getBoundingClientRect();
                    if (sidebarRect.top < stickyTopOffset) {
                        stickyControlsEl.style.transform = `translateY(-${stickyTopOffset - sidebarRect.top}px)`;
                    } else {
                        stickyControlsEl.style.transform = '';
                    }
                } else if (stickyControlsEl) {
                    stickyControlsEl.style.transform = '';
                }
                isSyncTicking = false;
            });
            isSyncTicking = true;
        }
    }

    window.addEventListener('scroll', syncStickyControls, { passive: true });
    window.addEventListener('resize', syncStickyControls, { passive: true });

    refreshDiscoveryView = () => {
        renderGenrePills(genreSearchInput ? genreSearchInput.value : '');
        filterAndRender();
        syncStickyControls();
    };

    refreshDiscoveryView();
}

const detailModal = document.getElementById('media-detail-modal');
const detailModalTitle = document.getElementById('modal-media-title');
const detailModalBody = document.getElementById('modal-media-body');

document.getElementById('btn-close-detail-modal')?.addEventListener('click', () => {
    detailModal?.classList.add('hidden');
});

detailModal?.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.add('hidden');
});

async function openMediaDetailModal(mediaId) {
    if (!detailModal || !detailModalBody) return;
    detailModal.classList.remove('hidden');
    detailModalTitle.textContent = 'Memuat detail...';
    detailModalBody.innerHTML = '<div class="py-12 text-center text-sm text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Mengambil data dari server...</div>';

    try {
        const result = await apiFetch(`/media/${mediaId}`);
        const item = result.data;
        const cover = escapeHtml(item.file_url || item.image || DEFAULT_COVER_IMAGE);
        const safeTitle = escapeHtml(item.title);
        const safeType = escapeHtml(item.type);
        const safeGenre = escapeHtml(item.genre || '-');
        const safeSynopsis = escapeHtml(item.synopsis || 'Belum ada sinopsis.');
        const isLoggedIn = Boolean(getToken());

        detailModalTitle.textContent = item.title;
        detailModalBody.innerHTML = `
            <div class="flex flex-col sm:flex-row gap-5">
                <img src="${cover}" alt="${safeTitle}" referrerpolicy="no-referrer" class="w-36 h-52 object-cover rounded-xl border border-white/10 flex-shrink-0 mx-auto sm:mx-0">
                <div class="flex-1 space-y-2.5 text-sm">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="bg-orange-600 text-white text-xs font-bold px-2.5 py-0.5 rounded">${safeType}</span>
                        <span class="text-orange-400 font-bold"><i class="fa-solid fa-star mr-1"></i>${Number(item.score).toFixed(2)}</span>
                        <span class="text-slate-400 text-xs">${item.year}</span>
                    </div>
                    <p class="text-xs text-slate-400"><strong class="text-slate-200">Genre:</strong> ${safeGenre}</p>
                    <p class="text-xs text-slate-300 leading-relaxed">${safeSynopsis}</p>
                    ${item.file_url ? `<p class="text-xs"><a href="${escapeHtml(item.file_url)}" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:text-emerald-300 underline"><i class="fa-solid fa-image mr-1"></i>Lihat Cover Upload Asli</a></p>` : ''}
                </div>
            </div>
            <div id="detail-collection-status" class="hidden p-3 rounded-xl border text-xs font-medium"></div>
            <div class="pt-3 border-t border-white/10 flex justify-end gap-3">
                ${isLoggedIn
                    ? `<button id="btn-add-to-collection" type="button" class="bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition cursor-pointer"><i class="fa-solid fa-bookmark mr-1.5"></i>Tambah ke Koleksi</button>`
                    : `<a href="login.html" class="bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition">Masuk untuk Menyimpan ke Koleksi</a>`
                }
            </div>
        `;

        const addBtn = document.getElementById('btn-add-to-collection');
        const statusEl = document.getElementById('detail-collection-status');
        addBtn?.addEventListener('click', async () => {
            const user = getUserData();
            if (!user?.id) {
                handleExpiredSession();
                return;
            }

            addBtn.disabled = true;
            addBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Menyimpan...';

            try {
                await apiFetch(`/users/${user.id}/collection`, {
                    method: 'POST',
                    body: JSON.stringify({ media_id: item.id }),
                });
                statusEl.textContent = 'Berhasil ditambahkan ke koleksi pribadi!';
                statusEl.className = 'p-3 rounded-xl border text-xs font-medium bg-emerald-500/10 border-emerald-500/30 text-emerald-300';
            } catch (error) {
                statusEl.textContent = error.message || 'Gagal menambahkan ke koleksi.';
                statusEl.className = 'p-3 rounded-xl border text-xs font-medium bg-red-500/10 border-red-500/30 text-red-300';
            } finally {
                addBtn.disabled = false;
                addBtn.innerHTML = '<i class="fa-solid fa-bookmark mr-1.5"></i>Tambah ke Koleksi';
            }
        });

        if (isLoggedIn) {
            recordRecentlyViewed(item.id);
        }
    } catch (error) {
        detailModalBody.innerHTML = `<div class="py-8 text-center text-xs text-red-400">${escapeHtml(error.message || 'Gagal memuat detail media.')}</div>`;
    }
}

document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-media-id]');
    if (!card) return;
    if (e.target.closest('a, button')) return;
    const mediaId = card.getAttribute('data-media-id');
    if (mediaId) openMediaDetailModal(mediaId);
});

const watchlistModal = document.getElementById('watchlist-modal');
const watchlistBody = document.getElementById('watchlist-modal-body');

document.getElementById('btn-close-watchlist-modal')?.addEventListener('click', () => {
    watchlistModal?.classList.add('hidden');
});

watchlistModal?.addEventListener('click', (e) => {
    if (e.target === watchlistModal) watchlistModal.classList.add('hidden');
});

async function openWatchlistModal() {
    const user = getUserData();
    if (!watchlistModal || !watchlistBody) return;

    watchlistModal.classList.remove('hidden');
    watchlistBody.innerHTML = '<div class="py-10 text-center text-sm text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat koleksi...</div>';

    try {
        const userId = user?.id || 1;
        const result = await apiFetch(`/users/${userId}/collection`);
        const items = result.data || [];

        if (items.length === 0) {
            watchlistBody.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">Koleksi kamu masih kosong. Klik konten mana saja untuk menambahkannya ke koleksi!</div>';
            return;
        }

        watchlistBody.innerHTML = items.map((item) => {
            const cover = escapeHtml(item.file_url || item.image || DEFAULT_COVER_IMAGE);
            return `
                <div class="flex items-center justify-between gap-3 p-3 bg-slate-950 border border-white/10 rounded-xl">
                    <div class="flex items-center gap-3 min-w-0">
                        <img src="${cover}" alt="${escapeHtml(item.title)}" referrerpolicy="no-referrer" class="w-11 h-14 object-cover rounded-lg">
                        <div class="min-w-0">
                            <h4 class="text-sm font-bold text-white truncate">${escapeHtml(item.title)}</h4>
                            <p class="text-[11px] text-slate-400">${escapeHtml(item.type)} • ⭐ ${Number(item.score).toFixed(1)}</p>
                        </div>
                    </div>
                    <button type="button" data-remove-collection="${item.id}" class="text-xs text-red-400 hover:text-white bg-red-600/20 hover:bg-red-600 px-3 py-1.5 rounded-lg transition cursor-pointer">
                        Hapus
                    </button>
                </div>
            `;
        }).join('');

        watchlistBody.querySelectorAll('[data-remove-collection]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const mediaId = btn.getAttribute('data-remove-collection');
                btn.disabled = true;
                try {
                    await apiFetch(`/users/${userId}/collection/${mediaId}`, { method: 'DELETE' });
                    openWatchlistModal();
                } catch {
                    btn.disabled = false;
                }
            });
        });
    } catch (error) {
        watchlistBody.innerHTML = `<div class="py-8 text-center text-xs text-red-400">${escapeHtml(error.message)}</div>`;
    }
}

document.getElementById('btn-open-watchlist')?.addEventListener('click', openWatchlistModal);
document.getElementById('mobile-btn-watchlist')?.addEventListener('click', openWatchlistModal);

const announcementsData = [
    {
        title: 'Website akan melakukan update besar besaran',
        date: '16 November 2025',
        url: '#',
    },
    {
        title: 'Pengumuman Rekrutmen Pengembangan Aplikasi',
        date: '03 August 2025',
        url: '#',
    },
];

function renderAnnouncementsSkeleton(count = 2) {
    return Array.from({ length: count }).map(() => `
        <div class="flex flex-col gap-2.5 bg-slate-900 p-4 rounded-xl border border-white/5 animate-pulse">
            <div class="h-4 bg-slate-800/80 rounded-md w-5/6"></div>
            <div class="h-3 bg-slate-800/80 rounded-md w-1/3"></div>
        </div>
    `).join('');
}

function renderAnnouncements() {
    const container = document.getElementById('announcements-list');
    if (!container) return;

    container.innerHTML = announcementsData.map((item) => `
        <a href="${escapeHtml(item.url)}" class="flex items-center gap-4 bg-slate-900 hover:bg-slate-800 p-4 rounded-xl border border-white/5 transition group shadow-md">
            <div class="flex flex-col">
                <h4 class="text-white text-sm font-bold mb-1.5 group-hover:text-orange-400 transition leading-snug line-clamp-2">${escapeHtml(item.title)}</h4>
                <span class="text-[11px] text-slate-500 font-medium">${escapeHtml(item.date)}</span>
            </div>
        </a>
    `).join('');
}

function formatVisitedAt(isoString) {
    if (!isoString) return 'Baru saja';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Baru saja';
    const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSeconds < 60) return 'Baru saja';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
    return date.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function createRecentlyViewedCardHtml(historyItem) {
    if (!historyItem?.media) return '';
    const item = normalizeApiMedia(historyItem.media);
    const imageUrl = escapeHtml(item.image || DEFAULT_COVER_IMAGE);
    const titleSafe = escapeHtml(item.title);
    const scoreText = item.score ? Number(item.score).toFixed(1) : '8.0';
    const typeText = escapeHtml(item.format || 'TV');
    const visitedText = escapeHtml(formatVisitedAt(historyItem.visited_at));

    return `
        <article class="flex flex-col group cursor-pointer" data-media-id="${item.id}">
            <div class="relative w-full aspect-[2/3] rounded-xl overflow-hidden border border-white/5 group-hover:border-orange-500/50 transition shadow-lg bg-slate-950">
                <img src="${imageUrl}" alt="${titleSafe}" loading="lazy" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" onerror="this.onerror=null; this.src='${DEFAULT_COVER_IMAGE}'">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-70 transition duration-500"></div>

                <div class="absolute top-2 left-2 bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-sm flex items-center gap-1 border border-white/10">
                    <i class="fa-solid fa-star text-orange-400"></i> ${scoreText}
                    <span class="bg-orange-500/20 text-orange-400 px-1 rounded ml-1 text-[9px] font-medium">${typeText}</span>
                </div>

                <button type="button" data-delete-history-id="${historyItem.id}" aria-label="Hapus riwayat" title="Hapus dari riwayat" class="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/75 hover:bg-red-600 text-slate-200 hover:text-white border border-white/15 flex items-center justify-center text-xs transition cursor-pointer">
                    <i class="fa-solid fa-xmark"></i>
                </button>

                <div class="absolute bottom-4 left-3 right-3 text-center">
                    <h3 class="text-sm font-bold text-white leading-tight group-hover:text-orange-400 transition drop-shadow-md line-clamp-2" title="${titleSafe}">
                        ${titleSafe}
                    </h3>
                </div>
            </div>

            <div class="flex items-center justify-between bg-slate-900 border border-white/5 px-3 py-1.5 rounded-lg text-[11px] text-slate-300 mt-2.5">
                <span class="truncate"><i class="fa-regular fa-clock text-[#ff7a40] mr-1"></i>${visitedText}</span>
                <span class="text-slate-500 shrink-0 ml-2">${item.year}</span>
            </div>
        </article>
    `;
}

async function deleteRecentlyViewedItem(historyId, btnEl) {
    if (!historyId || !btnEl) return;
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[10px]"></i>';

    try {
        await apiFetch(`/recently-viewed/${historyId}`, { method: 'DELETE' });
        await loadRecentlyViewed();
    } catch {
        btnEl.disabled = false;
        btnEl.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    }
}

async function loadRecentlyViewed() {
    const sectionEl = document.getElementById('recently-viewed-section');
    const gridEl = document.getElementById('recently-viewed-grid');
    const clearBtn = document.getElementById('btn-clear-recently-viewed');
    if (!sectionEl || !gridEl) return;

    if (!getToken()) {
        sectionEl.classList.add('hidden');
        clearBtn?.classList.add('hidden');
        gridEl.innerHTML = '';
        return;
    }

    sectionEl.classList.remove('hidden');
    gridEl.innerHTML = renderLoadingSkeleton(5);

    try {
        const result = await apiFetch('/recently-viewed');
        const items = result.data || [];

        if (items.length === 0) {
            clearBtn?.classList.add('hidden');
            gridEl.innerHTML = `
                <div class="col-span-full py-10 px-6 bg-slate-900/70 border border-white/5 rounded-2xl text-center">
                    <p class="text-sm font-medium text-slate-400">Belum ada riwayat kunjungan. Klik salah satu konten untuk mencatat riwayat secara otomatis.</p>
                </div>
            `;
            return;
        }

        clearBtn?.classList.remove('hidden');
        gridEl.innerHTML = items.map(createRecentlyViewedCardHtml).join('');

        gridEl.querySelectorAll('[data-delete-history-id]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const historyId = btn.getAttribute('data-delete-history-id');
                deleteRecentlyViewedItem(historyId, btn);
            });
        });
    } catch (error) {
        clearBtn?.classList.add('hidden');
        gridEl.innerHTML = renderErrorMessage(error.message || 'Gagal memuat riwayat kunjungan.', 'loadRecentlyViewed');
    }
}

async function recordRecentlyViewed(mediaId) {
    if (!getToken() || !mediaId) return;
    try {
        await apiFetch('/recently-viewed', {
            method: 'POST',
            body: JSON.stringify({ media_id: Number(mediaId) }),
        });
        await loadRecentlyViewed();
    } catch {
    }
}

document.getElementById('btn-clear-recently-viewed')?.addEventListener('click', async () => {
    const clearBtn = document.getElementById('btn-clear-recently-viewed');
    if (!clearBtn) return;
    if (!confirm('Yakin ingin menghapus semua riwayat kunjungan?')) return;

    clearBtn.disabled = true;
    clearBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[11px]"></i><span>Menghapus...</span>';

    try {
        await apiFetch('/recently-viewed', { method: 'DELETE' });
        await loadRecentlyViewed();
    } catch {
    } finally {
        clearBtn.disabled = false;
        clearBtn.innerHTML = '<i class="fa-solid fa-trash-can text-[11px]"></i><span>Hapus Semua</span>';
    }
});

async function reloadAllSections() {
    const announcementsEl = document.getElementById('announcements-list');
    if (announcementsEl) announcementsEl.innerHTML = renderAnnouncementsSkeleton(2);
    loadRecentlyViewed();
    await loadAppData(true);
    fetchFeaturedBanner();
    renderAnnouncements();
    fetchUpdateTerbaruData(currentUpdateCategory);
    fetchJikanData(currentCategory, 1, false);
    initDiscoverySection();
}

document.addEventListener('DOMContentLoaded', async () => {
    renderNavigationAuth();
    loadRecentlyViewed();
    const announcementsEl = document.getElementById('announcements-list');
    if (announcementsEl) announcementsEl.innerHTML = renderAnnouncementsSkeleton(2);
    await loadAppData();
    fetchFeaturedBanner();
    renderAnnouncements();
    fetchUpdateTerbaruData('anime');
    fetchJikanData('anime', 1, false);
    initDiscoverySection();
});
