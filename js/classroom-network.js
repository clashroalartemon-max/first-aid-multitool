(function (root) {
  "use strict";
  var NETWORK_KEY = "pp-classroom-network-v1";
  function normalizeApiBase(value) {
    var raw = String(value || "").trim();
    if (!raw) throw new Error("Укажите адрес сервера сетевого занятия.");
    var url;
    try { url = new URL(raw); } catch (error) { throw new Error("Адрес сервера должен быть полным URL, например https://example.workers.dev."); }
    var local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password ||
        (url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) {
      throw new Error("Используйте HTTPS-адрес Worker без логина, пароля, пути и параметров. HTTP допустим только для localhost.");
    }
    return url.origin;
  }
  async function createRoom(apiBase, payload) {
    var base = normalizeApiBase(apiBase);
    var response = await fetch(base + "/api/rooms", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), cache: "no-store"
    });
    var data;
    try { data = await response.json(); } catch (error) { throw new Error("Сервер вернул некорректный ответ."); }
    if (!response.ok) throw new Error(data.error || "Не удалось создать сетевую комнату.");
    if (!data.roomCode || !data.hostToken || !data.websocketUrl) throw new Error("Сервер вернул неполные данные комнаты.");
    return { apiBase: base, roomCode: data.roomCode, hostToken: data.hostToken, websocketUrl: data.websocketUrl, expiresAt: data.expiresAt };
  }
  function connect(room, auth, handlers) {
    handlers = handlers || {};
    var socket = null, timer = 0, closed = false, authenticated = false, queue = [];
    var delay = 1200;
    function status(message, error) { if (typeof handlers.onStatus === "function") handlers.onStatus(message, !!error); }
    function flush() {
      while (authenticated && queue.length && socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(queue.shift()));
      }
    }
    function open() {
      if (closed) return;
      authenticated = false;
      try { socket = new WebSocket(room.websocketUrl); }
      catch (error) { retry(); status("Не удалось открыть WebSocket.", true); return; }
      socket.addEventListener("open", function () {
        socket.send(JSON.stringify({ type: "auth", role: auth.role, token: auth.token, code: auth.code }));
      });
      socket.addEventListener("message", function (event) {
        var message;
        try { message = JSON.parse(String(event.data || "")); } catch (error) { status("Сервер прислал некорректное сообщение.", true); return; }
        if (message.type === "authenticated") {
          authenticated = true; delay = 1200; status("Подключено к комнате " + message.roomCode + ".");
          if (typeof handlers.onAuthenticated === "function") handlers.onAuthenticated(message);
          flush();
        }
        if (typeof handlers.onMessage === "function") handlers.onMessage(message);
      });
      socket.addEventListener("close", function (event) {
        authenticated = false;
        if (!closed && event.code !== 1008 && event.code !== 1009 && event.code !== 1003) { status("Связь прервана. Повторное подключение…", true); retry(); }
        else if (!closed) status("Сервер отклонил подключение. Проверьте код комнаты и код участника.", true);
      });
      socket.addEventListener("error", function () { status("Ошибка сетевого соединения.", true); });
    }
    function retry() {
      if (closed || timer) return;
      timer = root.setTimeout(function () { timer = 0; open(); }, delay);
      delay = Math.min(10000, Math.round(delay * 1.7));
    }
    open();
    return {
      send: function (message) {
        if (closed) return false;
        queue.push(message);
        if (queue.length > 10) queue.shift();
        flush();
        return true;
      },
      close: function () {
        closed = true; authenticated = false;
        if (timer) root.clearTimeout(timer);
        timer = 0;
        if (socket) { try { socket.close(1000, "Client closed"); } catch (error) {} }
      },
      isConnected: function () { return authenticated && socket && socket.readyState === WebSocket.OPEN; }
    };
  }
  function saveLearnerRoom(data) {
    try { sessionStorage.setItem(NETWORK_KEY, JSON.stringify(data)); return true; } catch (error) { return false; }
  }
  function readLearnerRoom() {
    try { var data = JSON.parse(sessionStorage.getItem(NETWORK_KEY) || "null"); return data && data.role === "learner" ? data : null; }
    catch (error) { return null; }
  }
  var learnerConnection = null;
  function resumeLearner() {
    var saved = readLearnerRoom();
    if (!saved || saved.role !== "learner" || !saved.websocketUrl || !saved.code) return;
    if (learnerConnection) learnerConnection.close();
    learnerConnection = connect({ websocketUrl: saved.websocketUrl }, { role: "learner", code: saved.code }, {
      onAuthenticated: function (message) {
        if (message.assignment) {
          try { sessionStorage.setItem("pp-learner-assignment-v1", JSON.stringify(message.assignment)); } catch (error) {}
        }
      },
      onMessage: function (message) {
        if (message.type === "assignment" && message.assignment) {
          try { sessionStorage.setItem("pp-learner-assignment-v1", JSON.stringify(message.assignment)); } catch (error) {}
        }
        if (message.type === "result-received") root.dispatchEvent(new CustomEvent("pp:network-result-received"));
        if (message.type === "room-closed") { clearLearnerRoom(); root.dispatchEvent(new CustomEvent("pp:network-room-closed")); }
        if (message.type === "error") root.dispatchEvent(new CustomEvent("pp:network-error", { detail: { message: message.message } }));
      },
      onStatus: function (message, error) {
        root.dispatchEvent(new CustomEvent("pp:network-status", { detail: { message: message, error: error } }));
      }
    });
  }
  root.PP_CLASSROOM_NETWORK = {
    normalizeApiBase: normalizeApiBase,
    createRoom: createRoom,
    connect: connect,
    saveLearnerRoom: saveLearnerRoom,
    readLearnerRoom: readLearnerRoom,
    clearLearnerRoom: function () { try { sessionStorage.removeItem(NETWORK_KEY); } catch (error) {} },
    networkKey: NETWORK_KEY,
    resumeLearner: resumeLearner,
    sendResult: function (result) { return !!learnerConnection && learnerConnection.send({ type: "result", result: result }); }
  };
  if (new URLSearchParams(window.location.search).get("learnerAssignment") === "1") resumeLearner();
  window.addEventListener("pp:network-result-received", function () {
    var note = document.querySelector(".scn-export-note");
    if (note) note.textContent = "Отчёт передан преподавателю и принят сетевой комнатой.";
  });
  window.addEventListener("pp:network-room-closed", function () {
    var note = document.querySelector(".scn-export-note");
    if (note) note.textContent = "Преподаватель закрыл сетевую комнату. Скачайте резервный файл и передайте его согласованным способом.";
  });
  window.addEventListener("pp:network-error", function (event) {
    var note = document.querySelector(".scn-export-note");
    if (note) note.textContent = "Не удалось передать отчёт автоматически: " + (event.detail && event.detail.message || "ошибка сети") + ". Скачайте файл и передайте его преподавателю.";
  });
})(window);
