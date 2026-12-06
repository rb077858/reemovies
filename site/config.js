// ReeMovies site settings.
window.REEMOVIES_CONFIG = {
  siteName: "ReeMovies",

  // Optional. A Google API key with the "Google Drive API" enabled
  // (https://console.cloud.google.com/apis/credentials). With it, movies
  // play in the site's own player, with the Hebrew subtitles and resume support.
  // Without it, movies play in the Google Drive player (no external subtitles).
  // Restrict the key to your site's domain (HTTP referrer restriction).
  driveApiKey: "",

  // Link to the public Drive folder holding the movies.
  driveFolderUrl: "https://drive.google.com/drive/folders/1G5-2_mgt6qcHJK2B3BDJHWSAdtHdalPP",
};
