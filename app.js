const menuToggle=document.getElementById("menuToggle");
const mainNav=document.getElementById("mainNav");

if(menuToggle&&mainNav){
  menuToggle.addEventListener("click",()=>{
    const open=mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded",String(open));
    menuToggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
    menuToggle.textContent=open?"✕":"☰";
  });
  mainNav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded","false");
    menuToggle.setAttribute("aria-label","Open navigation");
    menuToggle.textContent="☰";
  }));
}

const year=document.getElementById("year");
if(year) year.textContent=new Date().getFullYear();

/* Public read-only Jules Poker Night spreadsheet connection. */
const JPN_API_URL = "https://script.google.com/macros/s/AKfycbwH9-qLNmFiut5FS8Em-nZ6srRZyYH370ZJt41_ypkIjP1BeGjWtfD7qs0egER8DcLgWg/exec";

function jpnEl(tag, className, text) {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined && text!==null) node.textContent=String(text);
  return node;
}

function jpnMoney(value) {
  return Number(value||0).toLocaleString("en-US",{
    style:"currency",currency:"USD",maximumFractionDigits:2
  });
}

function jpnDate(value) {
  if(!value) return "Date to be announced";
  const parsed=new Date(value);
  if(Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US",{
    month:"long",day:"numeric",year:"numeric"
  });
}

function jpnTable(headers, rows, className="public-data-table") {
  const wrap=jpnEl("div","public-table-wrap");
  const table=jpnEl("table",className);
  const thead=jpnEl("thead");
  const headerRow=jpnEl("tr");
  headers.forEach(label=>headerRow.appendChild(jpnEl("th","",label)));
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody=jpnEl("tbody");
  rows.forEach(row=>{
    const tr=jpnEl("tr");
    row.forEach(value=>tr.appendChild(jpnEl("td","",value===null||value===undefined?"—":value)));
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function jpnReplaceEmpty(selector, content) {
  const empty=document.querySelector(selector);
  if(!empty) return;
  empty.replaceWith(content);
}

function jpnSetEmptyMessage(selector, title, description) {
  const empty=document.querySelector(selector);
  if(!empty) return;
  const heading=empty.querySelector("h3");
  const paragraph=empty.querySelector("p");
  if(heading) heading.textContent=title;
  if(paragraph) paragraph.textContent=description;
}

function jpnShowUnavailable(message) {
  document.querySelectorAll(".api-status").forEach(node=>{
    node.textContent=message;
  });
  const poolStatus=document.getElementById("poolStatus");
  if(poolStatus) poolStatus.textContent=message;
}

function jpnRenderLeaderboard(data) {
  const placeholder=document.getElementById("leaderboardPlaceholder");
  if(!placeholder) return;

  const results=data.leaderboard||[];
  if(!results.length) {
    jpnSetEmptyMessage("#leaderboardPlaceholder","No standings yet","Tournament standings will appear after the first HPTM results are imported.");
    return;
  }

  const rows=results.map((p,index)=>[
    index+1,
    p.playerName,
    p.eventsPlayed,
    p.wins,
    p.topThree,
    Number(p.averageFinish||0).toFixed(1),
    p.pointsComplete ? Number(p.totalPoints||0).toFixed(2) : "Review pending"
  ]);

  jpnReplaceEmpty("#leaderboardPlaceholder",jpnTable(
    ["Rank","Player","Events","Wins","Top 3","Avg. Finish","Season Points"],
    rows
  ));
}

function jpnRenderPlayerStats(data) {
  const placeholder=document.getElementById("playerStatsPlaceholder");
  if(!placeholder) return;

  const players=data.playerStats||[];
  if(!players.length) {
    jpnSetEmptyMessage("#playerStatsPlaceholder","Player statistics are not available yet","Player profiles will populate after tournament results are imported.");
    return;
  }

  const rows=players.map(p=>[
    p.playerName,
    p.eventsPlayed,
    p.wins,
    p.topThree,
    Number(p.averageFinish||0).toFixed(1),
    p.bestFinish,
    jpnMoney(p.totalPayout),
    p.pointsComplete ? Number(p.totalPoints||0).toFixed(2) : "Review pending"
  ]);

  jpnReplaceEmpty("#playerStatsPlaceholder",jpnTable(
    ["Player","Events","Wins","Top 3","Avg. Finish","Best Finish","Payouts","Points"],
    rows
  ));
}

function jpnRenderResults(data) {
  const placeholder=document.getElementById("resultsPlaceholder");
  if(!placeholder) return;

  const results=data.results||[];
  if(!results.length) {
    jpnSetEmptyMessage("#resultsPlaceholder","No results posted yet","Completed tournament finishes will appear here after an HPTM CSV is imported.");
    return;
  }

  const groups=new Map();
  results.forEach(row=>{
    if(!groups.has(row.eventNumber)) groups.set(row.eventNumber,[]);
    groups.get(row.eventNumber).push(row);
  });

  const container=jpnEl("div","public-results-list");
  Array.from(groups.entries()).forEach(([event,players])=>{
    players.sort((a,b)=>a.finish-b.finish);
    const section=jpnEl("section","public-event-results");
    section.appendChild(jpnEl("h3","",event));
    section.appendChild(jpnTable(
      ["Finish","Player","Payout","Bust Level"],
      players.map(p=>[
        p.finish,
        p.playerName,
        jpnMoney(p.payout),
        p.bustLevel || "—"
      ])
    ));
    container.appendChild(section);
  });

  jpnReplaceEmpty("#resultsPlaceholder",container);
}

function jpnStartingChips(eventNumber) {
  return String(eventNumber||"").toLowerCase()==="championship"
    ? "10,000"
    : /^event\s*#?\s*[1-8]$/i.test(String(eventNumber||"").trim())
      ? "5,000"
      : "—";
}

function jpnRenderSchedule(data) {
  const container=document.getElementById("scheduleTable");
  if(!container) return;

  const events=(data.events||[]).filter(e=>
    !String(e.eventNumber||"").toUpperCase().startsWith("TEST")
  );

  if(!events.length) {
    const empty=jpnEl("div","empty-state");
    empty.appendChild(jpnEl("span","","📅"));
    empty.appendChild(jpnEl("h3","","No events listed yet"));
    empty.appendChild(jpnEl("p","","Upcoming tournaments will appear here when they are added to the Events tab."));
    container.replaceChildren(empty);
    return;
  }

  const table=jpnTable(
    ["Event","Date","Starting Chips","Registration","Details"],
    events.map(e=>[
      e.eventNumber,
      jpnDate(e.date),
      jpnStartingChips(e.eventNumber),
      e.status || "Not set",
      e.registrationMessage || "Details to be announced"
    ])
  );

  container.replaceChildren(table);
}

function jpnRenderChampionship(data) {
  const fund=(data.championshipFund&&data.championshipFund.summary)||{};
  const poolTotal=document.getElementById("poolTotal");
  const contributionTotal=document.getElementById("contributionTotal");
  const rebuyTotal=document.getElementById("rebuyTotal");
  const adjustmentTotal=document.getElementById("adjustmentTotal");
  const poolStatus=document.getElementById("poolStatus");

  const braceletCost=Number(fund.braceletCost===undefined?40:fund.braceletCost);
  const grossContributions=Number(fund.totalAdded||0);
  const netPrizePool=Number(
    fund.netPrizePool===undefined
      ? Math.max(0,grossContributions-braceletCost)
      : fund.netPrizePool
  );

  if(poolTotal) poolTotal.textContent=jpnMoney(netPrizePool);
  // Calculate projected championship payouts.
const roundToNearestTwenty = amount =>
  Math.round(amount / 20) * 20;

const firstPayout = document.getElementById("projectedFirstPayout");
const secondPayout = document.getElementById("projectedSecondPayout");
const thirdPayout = document.getElementById("projectedThirdPayout");

if(firstPayout)
  firstPayout.textContent = jpnMoney(roundToNearestTwenty(netPrizePool * 0.60));

if(secondPayout)
  secondPayout.textContent = jpnMoney(roundToNearestTwenty(netPrizePool * 0.30));

if(thirdPayout)
  thirdPayout.textContent = jpnMoney(roundToNearestTwenty(netPrizePool * 0.10));
  if(contributionTotal) contributionTotal.textContent=jpnMoney(fund.entryContributions);
  if(rebuyTotal) rebuyTotal.textContent=jpnMoney(fund.rebuyContributions);
  if(adjustmentTotal) adjustmentTotal.textContent="−"+jpnMoney(braceletCost);
  if(poolStatus) {
    const updated=data.updatedAt ? new Date(data.updatedAt).toLocaleString() : "";
    const hasImports=(data.championshipFund&&data.championshipFund.events||[]).length>0;
    const remainingBraceletCost=Math.max(0,braceletCost-grossContributions);
    poolStatus.textContent=
      (hasImports
        ? "Net prize pool after the $40 championship bracelet deduction"
        : "No completed tournament imports have been recorded yet.")+
      (remainingBraceletCost>0
        ? " · $"+remainingBraceletCost.toFixed(2)+" of the bracelet cost remains to be covered"
        : "")+
      (updated?" · Updated "+updated:"");
  }

  const qualification=data.championshipQualifiers||{};
  const qualifiers=qualification.qualified||[];
  const standings=qualification.standings||[];
  const count=document.getElementById("qualifiedCount");
  const status=document.getElementById("qualificationStatus");
  const table=document.getElementById("qualificationTable");
  const review=document.getElementById("qualificationReview");

  if(count) count.textContent=qualifiers.length+" / "+(qualification.availableSeats||9);
  if(status) {
    status.textContent=qualification.reviewRequired
      ? "Some standings need review before the final qualifying positions can be confirmed."
      : "Top 9 eligible players qualify after playing at least 5 of the 8 regular-season events.";
  }
  if(review) {
    review.textContent=qualification.reviewRequired
      ? "A tie at the qualification cutoff or unresolved scoring item requires organizer review."
      : "";
    review.hidden=!qualification.reviewRequired;
  }
  if(table) {
    table.replaceChildren();
    if(qualifiers.length) {
      table.appendChild(jpnEl("h3","qualification-subheading","Current Championship Qualifiers"));
      table.appendChild(jpnTable(
        ["Rank","Player","Events Played","Season Points"],
        qualifiers.map(p=>[
          p.rank,
          p.playerName,
          p.eventsPlayed,
          p.seasonPoints===null ? "Review pending" : Number(p.seasonPoints).toFixed(2)
        ])
      ));
    } else {
      const empty=jpnEl("div","empty-state");
      empty.appendChild(jpnEl("span","","♛"));
      empty.appendChild(jpnEl("h3","","Qualifiers will appear here"));
      empty.appendChild(jpnEl("p","","Players become eligible after participating in at least five regular-season events. The top nine eligible players will be displayed here."));
      table.appendChild(empty);
    }

    if(standings.length) {
      table.appendChild(jpnEl("h3","qualification-subheading","Qualification Standings"));
      table.appendChild(jpnTable(
        ["Rank","Player","Events Played","Season Points","Status"],
        standings.map(p=>[
          p.rank || "—",
          p.playerName,
          p.eventsPlayed,
          p.seasonPoints===null ? "Review pending" : Number(p.seasonPoints).toFixed(2),
          p.status
        ])
      ));
    }
  }

  // Separate Championship Night results (never part of regular-season stats).
  const finalResults=data.championshipResults||[];
  const finalContainer=document.getElementById("championshipResultsTable");
  const winnerPanel=document.getElementById("championWinnerPanel");

  if(finalContainer) {
    finalContainer.replaceChildren();

    if(finalResults.length) {
      const sortedFinals=finalResults.slice().sort((a,b)=>a.finish-b.finish);
      const winner=sortedFinals.find(row=>Number(row.finish)===1);

      if(winnerPanel) {
        winnerPanel.hidden=!winner;
        if(winner) {
          const winnerName=document.getElementById("championWinnerName");
          const winnerPayout=document.getElementById("championWinnerPayout");
          if(winnerName) winnerName.textContent=winner.playerName;
          if(winnerPayout) winnerPayout.textContent=jpnMoney(winner.payout);
        }
      }

      finalContainer.appendChild(jpnTable(
        ["Finish","Player","Payout","Bust Level"],
        sortedFinals.map(row=>[
          row.finish,
          row.playerName,
          jpnMoney(row.payout),
          row.bustLevel || "—"
        ])
      ));
    } else {
      if(winnerPanel) winnerPanel.hidden=true;
      const empty=jpnEl("div","empty-state");
      empty.appendChild(jpnEl("span","","🏆"));
      empty.appendChild(jpnEl("h3","","Championship results will appear here"));
      empty.appendChild(jpnEl("p","","After Championship Night, the final HPTM CSV will publish the champion, finishing positions and payouts here."));
      finalContainer.appendChild(empty);
    }
  }

  const championshipEvent=(data.events||[]).find(e=>
    String(e.eventNumber||"").toLowerCase()==="championship"
  );
  const championshipDate=document.getElementById("championshipDate");
  if(championshipDate) {
    championshipDate.textContent=championshipEvent
      ? jpnDate(championshipEvent.date)
      : "Date to be announced";
  }
}

function jpnGetOpenActiveEvent(data) {
  const active = data.activeEvent;

  if (!active) return null;

  const eventKey = String(active.eventNumber || "")
    .toLowerCase()
    .replace(/[\s#]/g, "");

  const matchingEvent = (data.events || []).find(event =>
    String(event.eventNumber || "")
      .toLowerCase()
      .replace(/[\s#]/g, "") === eventKey
  );

  if (!matchingEvent) return null;

  return String(matchingEvent.status || "")
    .trim()
    .toLowerCase() === "open" ? active : null;
}

function jpnRenderHome(data) {
  const active = jpnGetOpenActiveEvent(data);
  const eventCard = document.querySelector(".upcoming-section .event-card");

  if (!eventCard) return;

  const button = eventCard.querySelector("#homeRegisterButton");

  // Keep registration disabled unless the event is confirmed Open.
  if (!active) {
    if (button) {
      button.removeAttribute("href");
      button.classList.add("button-disabled");
      button.setAttribute("aria-disabled", "true");
      button.textContent = "Registration Closed";
    }
    return;
  }

  const isChampionship =
    String(active.eventNumber || "").toLowerCase() === "championship";

  const dateNode = eventCard.querySelector(".event-date");
  if (dateNode) {
    dateNode.textContent = jpnDate(active.date).toUpperCase();
  }

  const topline = eventCard.querySelector(".event-topline");
  if (topline) {
    const label = topline.childNodes;
    if (label.length > 1) {
      label[1].textContent = isChampionship
        ? " CHAMPIONSHIP EVENT "
        : " REGULAR SEASON EVENT ";
    }
  }

  const chipStat = Array.from(eventCard.querySelectorAll(".event-stat"))
    .find(stat =>
      (stat.querySelector("span")?.textContent || "")
        .toLowerCase().includes("starting chips")
    );

  if (chipStat) {
    const value = chipStat.querySelector("strong");
    const label = chipStat.querySelector("span");

    if (value) {
      value.textContent = jpnStartingChips(active.eventNumber);
    }

    if (label) {
      label.textContent = isChampionship
        ? "Starting chips · Championship Night"
        : "Starting chips · regular-season event";
    }
  }

  const note = eventCard.querySelector(".event-note");
  if (note && active.registrationMessage) {
    note.textContent = active.registrationMessage;
  }

  // Enable direct registration only after confirming the event is Open.
  if (button) {
    if (button.dataset.registrationUrl) {
      button.setAttribute("href", button.dataset.registrationUrl);
    }

    button.classList.remove("button-disabled");
    button.removeAttribute("aria-disabled");
    button.textContent = "Register for " + active.eventNumber;
  }
}

function jpnRenderRegistration(data) {
  const active=jpnGetOpenActiveEvent(data);
  const heading=document.getElementById("registerHeading");
  const eyebrow=document.getElementById("registerEventEyebrow");
  const description=document.getElementById("registerDescription");
  const button=document.getElementById("registerButton");
  const status=document.getElementById("registrationStatus");

  if(!heading || !button) return;
  if (!button.dataset.registrationUrl && button.getAttribute("href")) {
  button.dataset.registrationUrl = button.getAttribute("href");
  }

  if(!active) {
    if(eyebrow) eyebrow.textContent="REGISTRATION CLOSED";
    heading.textContent="Registration is currently closed";
    if(description) description.textContent="Please check back when the next event opens.";
    button.removeAttribute("href");
    button.classList.add("button-disabled");
    button.setAttribute("aria-disabled","true");
    button.textContent="Registration closed";
    if(status) status.textContent="There is no event currently open for registration.";
    return;
  }

  if(eyebrow) eyebrow.textContent=active.eventNumber.toUpperCase();
  heading.textContent=active.eventNumber+" Registration";
  if(description) description.textContent=active.registrationMessage ||
    "Use the button below to register for "+active.eventNumber+".";
  if (button.dataset.registrationUrl) {
  button.setAttribute("href", button.dataset.registrationUrl);
  }
  
button.classList.remove("button-disabled");
button.removeAttribute("aria-disabled");
  button.textContent="Register for "+active.eventNumber;
  
  if(status) status.textContent="Only approved players who have not yet registered for this event will appear in the registration form.";
  }

function jpnReceiveData(data) {
  if (jpnDataRequestTimeout) {
    window.clearTimeout(jpnDataRequestTimeout);
    jpnDataRequestTimeout = null;
  }

  jpnDataRequestInFlight = false;

  if (jpnActiveDataScript) {
    jpnActiveDataScript.remove();
    jpnActiveDataScript = null;
  }

  if (!data || data.ok !== true) {
    jpnShowUnavailable("League data is temporarily unavailable.");
    return;
  }

  window.JPN_PUBLIC_DATA = data;

  jpnRenderLeaderboard(data);
  jpnRenderPlayerStats(data);
  jpnRenderResults(data);
  jpnRenderSchedule(data);
  jpnRenderChampionship(data);
  jpnRenderHome(data);
  jpnRenderRegistration(data);

  document.querySelectorAll(".api-status").forEach(node => {
    node.textContent = "Live league data connected.";
  });
}

window.jpnReceiveData = jpnReceiveData;

let jpnDataRequestInFlight = false;
let jpnActiveDataScript = null;
let jpnDataRequestTimeout = null;

function jpnLoadPublicData() {
  if (jpnDataRequestInFlight) return;

  jpnDataRequestInFlight = true;

  const script = document.createElement("script");
  const separator = JPN_API_URL.includes("?") ? "&" : "?";

  jpnActiveDataScript = script;

  script.src = JPN_API_URL + separator +
    "callback=jpnReceiveData&_=" + Date.now();

  script.async = true;

  script.onerror = () => {
    if (jpnActiveDataScript !== script) return;

    jpnDataRequestInFlight = false;
    jpnActiveDataScript = null;
    script.remove();

    if (jpnDataRequestTimeout) {
      window.clearTimeout(jpnDataRequestTimeout);
      jpnDataRequestTimeout = null;
    }

    jpnShowUnavailable(
      "Live league data could not be loaded. Please try refreshing."
    );
  };

  document.head.appendChild(script);

  jpnDataRequestTimeout = window.setTimeout(() => {
    if (jpnActiveDataScript !== script) return;

    jpnDataRequestInFlight = false;
    jpnActiveDataScript = null;
    jpnDataRequestTimeout = null;
    script.remove();

    if (!window.JPN_PUBLIC_DATA) {
      jpnShowUnavailable(
        "Live league data is taking too long to load. Please refresh."
      );
    }
  }, 10000);
}

// Load immediately and refresh every 15 seconds.
jpnLoadPublicData();
window.setInterval(jpnLoadPublicData, 15000);
