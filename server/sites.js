// The official website of companies that often hire here, so their logo is found
// from any post, even one that links to a form. A name alone proves nothing about
// a company that is not in this list. Add a line only when the name cannot mean
// another company, and check the website by hand.
import { COMPANIES, compact } from './companies.js';

const LIST = `
3m.com 3M
abb.com ABB
abbott.com Abbott, Abbott Laboratories
ab-inbev.com AB InBev, Anheuser-Busch InBev
accenture.com Accenture
acko.com Acko
adani.com Adani, Adani Group
adityabirla.com Aditya Birla Group
adp.com ADP
airbnb.com Airbnb
airbus.com Airbus
airtel.com Airtel, Bharti Airtel
akamai.com Akamai, Akamai Technologies
alcon.com Alcon
allianz.com Allianz
alstom.com Alstom
altera.com Altera
altimetrik.com Altimetrik
amadeus.com Amadeus
amd.com AMD, Advanced Micro Devices
amdocs.com Amdocs
ameriprise.com Ameriprise, Ameriprise Financial
analog.com Analog Devices
angelone.in Angel One
anthropic.com Anthropic
appliedmaterials.com Applied Materials
aramco.com Aramco, Saudi Aramco
arcesium.com Arcesium
arm.com Arm, Arm Holdings
arista.com Arista, Arista Networks
asianpaints.com Asian Paints
astrazeneca.com AstraZeneca
athenahealth.com athenahealth
autodesk.com Autodesk
automationanywhere.com Automation Anywhere
avalara.com Avalara
axisbank.com Axis Bank
bain.com Bain, Bain & Company
bajajfinserv.in Bajaj Finserv
basf.com BASF
bcg.com BCG, Boston Consulting Group
bigbasket.com BigBasket
blackrock.com BlackRock
bloomberg.com Bloomberg
blinkit.com Blinkit
bmw.com BMW, BMW Group
bnymellon.com BNY, BNY Mellon
bnpparibas.com BNP Paribas
boeing.com Boeing
bosch.com Bosch
browserstack.com BrowserStack
broadcom.com Broadcom
byjus.com Byju's
cadence.com Cadence, Cadence Design Systems
capitalone.com Capital One
carousell.com Carousell, Carousell Group
cars24.com CARS24
caterpillar.com Caterpillar
cbre.com CBRE
cgi.com CGI
chargebee.com Chargebee
cipla.com Cipla
citi.com Citi, Citibank, Citigroup
citrix.com Citrix
cleartrip.com Cleartrip
clickpost.ai ClickPost
cloudera.com Cloudera
cloudsek.com CloudSEK
coca-colacompany.com Coca-Cola, The Coca-Cola Company
codingninjas.com Coding Ninjas
cohesity.com Cohesity
coinbase.com Coinbase
coindcx.com CoinDCX
coinswitch.co CoinSwitch
commvault.com Commvault
concentrix.com Concentrix
conduent.com Conduent
confluent.io Confluent
coursera.org Coursera
cred.club CRED
crowdstrike.com CrowdStrike
cult.fit Curefit, Cult.fit, Cultfit
cummins.com Cummins
cyient.com Cyient
danfoss.com Danfoss
databricks.com Databricks
datadoghq.com Datadog
dbs.com DBS, DBS Bank
deshaw.com D. E. Shaw, DE Shaw, D E Shaw, The D. E. Shaw Group
dell.com Dell, Dell Technologies
delhivery.com Delhivery
db.com Deutsche Bank
dhl.com DHL
diageo.com Diageo
disney.com Disney, The Walt Disney Company
docusign.com DocuSign
dow.com Dow
dream11.com Dream11
drreddys.com Dr. Reddy's, Dr Reddys Laboratories
dropbox.com Dropbox
dxc.com DXC, DXC Technology
eaton.com Eaton
ebay.com eBay
elastic.co Elastic
emerson.com Emerson
epam.com EPAM, EPAM Systems
ericsson.com Ericsson
exlservice.com EXL, EXL Service
expediagroup.com Expedia, Expedia Group
ey.com EY, Ernst & Young
exotel.com Exotel
factset.com FactSet
fidelity.com Fidelity, Fidelity Investments
fico.com FICO
fiserv.com Fiserv
fisglobal.com FIS, FIS Global
firstcitizens.com First Citizens, First Citizens Bank
flex.com Flex, Flextronics
fractal.ai Fractal, Fractal Analytics
ge.com General Electric
gehealthcare.com GE HealthCare
geaerospace.com GE Aerospace
genpact.com Genpact
glean.com Glean
globallogic.com GlobalLogic
godaddy.com GoDaddy
gocomet.com GoComet
godrej.com Godrej
grab.com Grab
graviton.co.in Graviton Research Capital
greyorange.com GreyOrange
greythr.com greytHR
groww.in Groww
gsk.com GSK, GlaxoSmithKline
gupshup.ai Gupshup
hackerrank.com HackerRank
hackerearth.com HackerEarth
halliburton.com Halliburton
hashedin.com HashedIn, HashedIn by Deloitte
hashicorp.com HashiCorp
hcltech.com HCL, HCLTech, HCL Technologies
hdfcbank.com HDFC Bank, HDFC
headout.com Headout
heromotocorp.com Hero MotoCorp
hevodata.com Hevo, Hevo Data
hexaware.com Hexaware, Hexaware Technologies
hindustanpetroleum.com HPCL, Hindustan Petroleum
hitachi.com Hitachi
hyundai.com Hyundai
honeywell.com Honeywell
hp.com HP, HP Inc
hsbc.com HSBC
hubspot.com HubSpot
hul.co.in HUL, Hindustan Unilever
icicibank.com ICICI Bank, ICICI
idfcfirstbank.com IDFC First Bank
imc.com IMC Trading
indeed.com Indeed
indiamart.com IndiaMART
indmoney.com INDmoney
infineon.com Infineon, Infineon Technologies
infor.com Infor
informatica.com Informatica
inmobi.com InMobi
innovaccer.com Innovaccer
intercom.com Intercom
isolvedhcm.com isolved, isolved HCM
isro.gov.in ISRO
itcportal.com ITC, ITC Limited
janestreet.com Jane Street
jio.com Jio, Reliance Jio
jetbrains.com JetBrains
jll.com JLL
jnj.com Johnson & Johnson, J&J
johndeere.com John Deere
joshtalks.com Josh Talks
jupiter.money Jupiter Money
kla.com KLA
komodohealth.com Komodo Health
kotak.com Kotak, Kotak Mahindra Bank
kpit.com KPIT, KPIT Technologies
kpmg.com KPMG
lamresearch.com Lam Research
larsentoubro.com L&T, Larsen & Toubro
leadsquared.com LeadSquared
lenovo.com Lenovo
lenskart.com Lenskart
lg.com LG, LG Electronics
lilly.com Eli Lilly, Lilly
lloydsbankinggroup.com Lloyds Banking Group
loreal.com L'Oréal, Loreal
lowes.com Lowe's
lseg.com LSEG, London Stock Exchange Group
ltimindtree.com LTIMindtree, LTI Mindtree
ltts.com LTTS, L&T Technology Services
lyft.com Lyft
mahindra.com Mahindra, Mahindra & Mahindra
makemytrip.com MakeMyTrip
marutisuzuki.com Maruti Suzuki
marvell.com Marvell, Marvell Technology
mcafee.com McAfee
mckinsey.com McKinsey, McKinsey & Company
mediatek.com MediaTek
medtronic.com Medtronic
meesho.com Meesho
mercedes-benz.com Mercedes-Benz, Mercedes Benz
micron.com Micron, Micron Technology
mindtickle.com Mindtickle
mongodb.com MongoDB
moglix.com Moglix
motorolasolutions.com Motorola Solutions
mphasis.com Mphasis
myntra.com Myntra
nagarro.com Nagarro
nanonets.com Nanonets
navi.com Navi
nestle.com Nestlé, Nestle
netapp.com NetApp
netflix.com Netflix
netmeds.com Netmeds
newrelic.com New Relic
nference.com nference
nokia.com Nokia
nomura.com Nomura
notion.com Notion
novartis.com Novartis
npci.org.in NPCI
ntt.com NTT
nttdata.com NTT DATA
nutanix.com Nutanix
nxp.com NXP, NXP Semiconductors
nykaa.com Nykaa
oaknorth.com OakNorth
okta.com Okta
olacabs.com Ola, Ola Cabs
olaelectric.com Ola Electric
ongc.co.in ONGC
openai.com OpenAI
optum.com Optum
optiver.com Optiver
oyorooms.com OYO, OYO Rooms
paloaltonetworks.com Palo Alto Networks
palantir.com Palantir
panasonic.com Panasonic
pepsico.com PepsiCo, Pepsi
persistent.com Persistent, Persistent Systems
pfizer.com Pfizer
pg.com P&G, Procter & Gamble, Procter and Gamble
philips.com Philips
pw.live Physics Wallah, PhysicsWallah
pinelabs.com Pine Labs
pinterest.com Pinterest
policybazaar.com Policybazaar
publicissapient.com Publicis Sapient
quadeye.com Quadeye
quest-global.com Quest Global
quora.com Quora
rapidclaims.ai RapidClaims
rakuten.com Rakuten
reddit.com Reddit
redbus.in redBus
regalrexnord.com Regal Rexnord
ril.com Reliance, Reliance Industries
ridecell.com Ridecell
rockstargames.com Rockstar Games
rocketlane.com Rocketlane
rolls-royce.com Rolls Royce, Rolls-Royce
roblox.com Roblox
saint-gobain.com Saint-Gobain
sandisk.com SanDisk
sbi.co.in SBI, State Bank of India
schneider-electric.com Schneider Electric
seagate.com Seagate
sharechat.com ShareChat
shell.com Shell
shopify.com Shopify
siemens-healthineers.com Siemens Healthineers
simplilearn.com Simplilearn
slack.com Slack
slb.com SLB, Schlumberger
smytten.com Smytten
snapchat.com Snapchat
snap.com Snap Inc
societegenerale.com Societe Generale, Société Générale, Society Generale
sony.com Sony
spglobal.com S&P Global
splunk.com Splunk
spotify.com Spotify
sprinklr.com Sprinklr
sprinto.com Sprinto
sc.com Standard Chartered, Standard Chartered Bank
statestreet.com State Street
st.com STMicroelectronics
super.money SuperMoney, Super.money
superleap.com Superleap
suzlon.com Suzlon
synopsys.com Synopsys
synchrony.com Synchrony, Synchrony Financial
target.com Target
tata.com Tata, Tata Group
tataelxsi.com Tata Elxsi
tatamotors.com Tata Motors
tatasteel.com Tata Steel
tatatechnologies.com Tata Technologies
teachmint.com Teachmint
techmahindra.com Tech Mahindra
tdsynnex.com Tech Data, TD SYNNEX
tekion.com Tekion
teradata.com Teradata
tesco.com Tesco
tesla.com Tesla
ti.com Texas Instruments
thoughtworks.com Thoughtworks
thoughtspot.com ThoughtSpot
tiktok.com TikTok
titancompany.in Titan Company
tomtom.com TomTom
tower-research.com Tower Research, Tower Research Capital
trellix.com Trellix
turing.com Turing
twilio.com Twilio
ubs.com UBS
ukg.com UKG
unacademy.com Unacademy
unilever.com Unilever
uipath.com UiPath
unitedhealthgroup.com UnitedHealth Group
upgrad.com upGrad
upstox.com Upstox
urbancompany.com Urban Company
vedantu.com Vedantu
veeam.com Veeam
verizon.com Verizon
vistancenetworks.com Vistance Networks
vmware.com VMware
vodafone.com Vodafone
volkswagen.com Volkswagen
wayfair.com Wayfair
wayground.com Wayground, Quizizz
westernunion.com Western Union
whatfix.com Whatfix
workday.com Workday
worldquant.com WorldQuant
xiaomi.com Xiaomi
yahoo.com Yahoo
youtube.com YouTube
zepto.com Zepto
zerodha.com Zerodha
zeta.tech Zeta
zoho.com Zoho, Zoho Corporation
zoom.com Zoom
zs.com ZS, ZS Associates
zscaler.com Zscaler`;

/** @type {Map<string, string>} */
const SITE = new Map(COMPANIES.flatMap((c) => [c.name, ...(c.aliases ?? [])].map((n) => [compact(n), c.domains[0]])));
/** Accents are kept as plain letters. */
export const nameKey = (/** @type {string} */ name) => compact(name.normalize('NFKD').replace(/\p{M}/gu, ''));
for (const line of LIST.trim().split('\n')) {
  const at = line.indexOf(' ');
  for (const name of line.slice(at + 1).split(', ')) SITE.set(nameKey(name), line.slice(0, at));
}

/** The name without the emoji, note in brackets or legal ending that a post adds to it. */
export function plainName(/** @type {string} */ name) {
  return name.replace(/\([^)]*\)/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/(?:[\s,.]+(?:pvt|private|ltd|limited|inc|llp|llc|corp|corporation|plc|gmbh|india))+[\s.]*$/i, '').replace(/\s+/g, ' ').trim();
}

/** @param {string | null | undefined} company @returns {string | null} */
export function siteFor(company) {
  if (!company) return null;
  return SITE.get(nameKey(company)) ?? SITE.get(nameKey(plainName(company))) ?? null;
}
