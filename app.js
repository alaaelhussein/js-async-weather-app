// ===============================
// 1) RÉCUPÉRATION DES ÉLÉMENTS HTML
// ===============================

// On récupère les éléments dont on a besoin dans la page.
// Cela évite de refaire querySelector/getElementById partout.
const form = document.getElementById("weather-form");
const cityInput = document.getElementById("city-input");
const message = document.getElementById("message");

const weatherCard = document.getElementById("weather-card");
const cityName = document.getElementById("city-name");
const country = document.getElementById("country");
const temperature = document.getElementById("temperature");
const wind = document.getElementById("wind");
const time = document.getElementById("time");

const lastSearch = document.getElementById("last-search");
const reloadLastBtn = document.getElementById("reload-last");

// ===============================
// 2) FONCTIONS UTILITAIRES D'AFFICHAGE
// ===============================

// Fonction pour afficher un message à l'utilisateur.
// Exemple : chargement, erreur, succès.
function setMessage(text, color = "black") {
  message.textContent = text;
  message.style.color = color;
}

// Fonction pour afficher les données météo dans la carte résultat.
function displayWeather(locationData, weatherData) {
  // locationData vient de l'API de géocodage
  // weatherData vient de l'API météo

  cityName.textContent = locationData.name;
  country.textContent = locationData.country || "Inconnu";

  // On lit les données actuelles renvoyées par Open-Meteo
  temperature.textContent = `${weatherData.current.temperature_2m} ${weatherData.current_units.temperature_2m}`;
  wind.textContent = `${weatherData.current.wind_speed_10m} ${weatherData.current_units.wind_speed_10m}`;

  // Open-Meteo renvoie une date ISO ; on l'affiche au format français.
  const localDate = new Date(weatherData.current.time);
  if (Number.isNaN(localDate.getTime())) {
    time.textContent = weatherData.current.time;
  } else {
    time.textContent = new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(localDate);
  }

  // On rend la carte visible
  weatherCard.classList.remove("hidden");
}

// Fonction pour masquer la carte météo.
function hideWeather() {
  weatherCard.classList.add("hidden");
}

// ===============================
// 3) LOCAL STORAGE
// ===============================

// Sauvegarder la dernière ville recherchée dans le stockage local.
// localStorage stocke des chaînes de caractères.
function saveLastCity(city) {
  localStorage.setItem("last-city", city);
}

// Lire la dernière ville sauvegardée.
function getLastCity() {
  return localStorage.getItem("last-city");
}

// Afficher dans l'interface la dernière ville sauvegardée.
function updateLastSearchUI() {
  const savedCity = getLastCity();

  if (savedCity) {
    lastSearch.textContent = savedCity;
  } else {
    lastSearch.textContent = "Aucune recherche enregistrée.";
  }
}

// ===============================
// 4) APPEL API GÉOCODAGE
// ===============================

// Cette fonction reçoit un nom de ville (ex: "Paris")
// puis appelle l'API de géocodage Open-Meteo.
// La documentation indique que l'endpoint de recherche accepte
// un terme et renvoie une liste de résultats avec latitude/longitude.
async function getCityCoordinates(city) {
  // encodeURIComponent protège la ville dans l'URL
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=fr&format=json`;

  // fetch renvoie une Promise
  const response = await fetch(url);

  // On vérifie si la réponse HTTP est correcte
  if (!response.ok) {
    throw new Error(`Erreur géocodage : ${response.status}`);
  }

  // response.json() renvoie aussi une Promise
  const data = await response.json();

  // Si l'API ne renvoie pas de résultat, on lance une erreur
  if (!data.results || data.results.length === 0) {
    throw new Error("Ville introuvable.");
  }

  // On retourne le premier résultat
  return data.results[0];
}

// ===============================
// 5) APPEL API MÉTÉO
// ===============================

// Cette fonction reçoit latitude et longitude,
// puis demande la météo actuelle.
// L'API forecast d'Open-Meteo accepte des coordonnées
// et des variables comme temperature_2m ou wind_speed_10m.
async function getWeather(latitude, longitude) {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${latitude}` +
    `&longitude=${longitude}` +
    `&current=temperature_2m,wind_speed_10m` +
    `&timezone=auto`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erreur météo : ${response.status}`);
  }

  const data = await response.json();

  return data;
}

// ===============================
// 6) FONCTION PRINCIPALE
// ===============================

// Cette fonction enchaîne tout :
// 1. chercher la ville
// 2. récupérer la météo
// 3. afficher le résultat
// 4. sauvegarder la ville
async function searchWeatherByCity(city) {
  try {
    // On affiche un message temporaire
    setMessage("Chargement...", "blue");

    // On cache l'ancienne météo pendant le chargement
    hideWeather();

    // Étape 1 : géocodage
    const locationData = await getCityCoordinates(city);

    // Étape 2 : météo
    const weatherData = await getWeather(locationData.latitude, locationData.longitude);

    // Étape 3 : affichage dans le DOM
    displayWeather(locationData, weatherData);

    // Étape 4 : sauvegarde locale
    saveLastCity(locationData.name);
    updateLastSearchUI();

    // Message de succès
    setMessage("Météo chargée avec succès.", "green");
  } catch (error) {
    // En cas d'erreur, on affiche un message compréhensible
    setMessage(error.message, "red");
    hideWeather();
    console.error(error);
  }
}

// ===============================
// 7) ÉVÉNEMENT SUR LE FORMULAIRE
// ===============================

// Quand l'utilisateur soumet le formulaire :
form.addEventListener("submit", async (event) => {
  // On empêche le rechargement automatique de la page
  event.preventDefault();

  // On nettoie la valeur saisie
  const city = cityInput.value.trim();

  // Sécurité : si vide, on arrête
  if (!city) {
    setMessage("Merci de saisir une ville.", "red");
    hideWeather();
    return;
  }

  // On lance la recherche
  await searchWeatherByCity(city);
});

// ===============================
// 8) BOUTON "RECHARGER LA DERNIÈRE VILLE"
// ===============================

// Ce bouton relance une recherche avec la dernière ville sauvegardée.
reloadLastBtn.addEventListener("click", async () => {
  const savedCity = getLastCity();

  if (!savedCity) {
    setMessage("Aucune ville sauvegardée.", "red");
    return;
  }

  // On remet aussi le nom dans l'input
  cityInput.value = savedCity;

  // On relance la recherche
  await searchWeatherByCity(savedCity);
});

// ===============================
// 9) AU CHARGEMENT DE LA PAGE
// ===============================

// Quand la page est prête, on met à jour l'affichage
// de la dernière recherche.
window.addEventListener("DOMContentLoaded", () => {
  updateLastSearchUI();
});