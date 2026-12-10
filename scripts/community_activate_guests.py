"""Attivazione mirata del provider anonimo sul solo progetto Community.
Non modifica IAM, piano Firebase, utenti reali o regole del database.
La pubblicazione ospiti si apre soltanto dopo i controlli reali, con rollback del flag.
"""
import json, os, re, sys, time
from pathlib import Path
import community_moderator as cm

CONFIG="https://identitytoolkit.googleapis.com/admin/v2/projects/che-si-fa-community/config"
AUTH="https://identitytoolkit.googleapis.com/v1/accounts:"
MASK="signIn.anonymous.enabled"
ROOT=Path(__file__).resolve().parent.parent

def enabled(config):
    return config.get("signIn",{}).get("anonymous",{}).get("enabled") is True

def check_response(r,step,allowed=(200,)):
    if r.status_code not in allowed:
        raise RuntimeError(step+"_"+str(r.status_code))
    return r

def auth_client():
    from google.oauth2 import service_account
    from google.auth.transport.requests import AuthorizedSession
    info=json.loads(os.environ["COMMUNITY_FIREBASE_SERVICE_ACCOUNT"])
    if info.get("project_id")!=cm.PROJECT or info.get("type")!="service_account" or not str(info.get("client_email","")).endswith("@"+cm.PROJECT+".iam.gserviceaccount.com") or info.get("token_uri")!="https://oauth2.googleapis.com/token":
        raise RuntimeError("wrong_project")
    return AuthorizedSession(service_account.Credentials.from_service_account_info(info,scopes=["https://www.googleapis.com/auth/identitytoolkit"]))

def toggle_provider(session, value):
    r=session.patch(CONFIG,params={"updateMask":MASK},json={"signIn":{"anonymous":{"enabled":value}}},timeout=20)
    check_response(r,"provider_update")
    if enabled(check_response(session.get(CONFIG,timeout=20),"provider_read").json())!=value:
        raise RuntimeError("provider_not_confirmed")

def test_session(db, token, uid, opened):
    import requests
    def read(path,params=None):
        return requests.get(cm.URL+"/"+path+".json",params={"auth":token,**(params or {})},timeout=15)
    for path in ["settings/open","settings/guestOpen","moderators/"+uid,"bans/"+uid,"submissions/"+uid]:
        r=check_response(read(path),"guest_read")
        if path=="settings/open" and r.json() is not True:raise RuntimeError("community_closed")
        if path=="settings/guestOpen" and (r.json() is True)!=opened:raise RuntimeError("guest_flag_mismatch")
        if path.startswith("moderators/") and r.json() is True:raise RuntimeError("guest_admin")
    q={"orderBy":json.dumps("$key"),"limitToLast":"1"}
    check_response(read("published",q),"legacy_private",(401,403))
    check_response(read("guestPublished",q),"guest_feed",(200,) if opened else (401,403))
    check_response(requests.get(cm.URL+"/guestPublished.json",params=q,timeout=15),"unauthenticated_private",(401,403))

def run():
    import requests
    db=cm.client()
    cm.identity_rules(db,install=False)
    if check_response(db.get(cm.URL+"/settings/open.json",timeout=15),"open_read").json() is not True:
        raise RuntimeError("community_closed")
    flag_url=cm.URL+"/settings/guestOpen.json"
    initial=check_response(db.get(flag_url,headers={"X-Firebase-ETag":"true"},timeout=15),"flag_read")
    previous=initial.json()
    if previous not in (None,False,True):raise RuntimeError("unknown_flag")
    etag=initial.headers.get("ETag")
    if not etag:raise RuntimeError("missing_etag")
    admin=None
    initial_enabled=None
    # Solo la chiave pubblica di configurazione del progetto, mai una credenziale segreta.
    web=(ROOT/"community-config.js").read_text()
    if 'projectId: "che-si-fa-community"' not in web:raise RuntimeError("wrong_web_project")
    key=re.search(r'apiKey:\s*"([A-Za-z0-9_-]+)"',web)
    if not key:raise RuntimeError("public_config_missing")
    params={"key":key.group(1)}
    headers={"Referer":"https://chesifacerignola.it/","Origin":"https://chesifacerignola.it"}
    token=None
    changed_flag=False
    changed_provider=False
    try:
        def signup():
            return requests.post(AUTH+"signUp",params=params,headers=headers,json={"returnSecureToken":True},timeout=20)
        r=signup()
        if r.status_code!=200:
            try:reason=r.json().get("error",{}).get("message","")
            except ValueError:reason=""
            if r.status_code==400 and reason=="OPERATION_NOT_ALLOWED":
                admin=auth_client()
                config_response=admin.get(CONFIG,timeout=20)
                if config_response.status_code==403:
                    raise RuntimeError("anonymous_disabled_admin_permission_denied")
                initial_enabled=enabled(check_response(config_response,"provider_read").json())
                if not initial_enabled:
                    toggle_provider(admin,True);changed_provider=True
                for attempt in range(3):
                    r=signup()
                    if r.status_code==200:break
                    if attempt<2:time.sleep(2)
            check_response(r,"anonymous_signup")
        data=r.json();token=data.get("idToken");uid=data.get("localId")
        if not token or not isinstance(uid,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}",uid):raise RuntimeError("anonymous_invalid")
        test_session(db,token,uid,previous is True)
        if previous is not True:
            check_response(db.put(flag_url,headers={"If-Match":etag},json=True,timeout=15),"flag_write")
            changed_flag=True
        test_session(db,token,uid,True)
        # Invio reale solo nella coda privata; il workflow condivide la concorrenza
        # della moderazione. Rimuovi sempre il record del solo account di prova.
        submission=cm.URL+"/submissions/"+uid+".json"
        try:
            check_response(requests.put(submission,params={"auth":token},json={"guest":True,"text":"Ci sono eventi nel fine settimana?","createdAt":{".sv":"timestamp"},"state":"pending"},timeout=15),"guest_submit")
            record=check_response(db.get(submission,timeout=15),"guest_queue_read").json()
            if not isinstance(record,dict) or record.get("guest") is not True or record.get("state")!="pending":
                raise RuntimeError("guest_queue_not_confirmed")
        finally:
            check_response(db.delete(submission,timeout=15),"guest_queue_cleanup")
        check_response(requests.post(AUTH+"delete",params=params,headers=headers,json={"idToken":token},timeout=20),"guest_account_cleanup")
        token=None
        print("Community: provider anonimo, separazione feed, coda ospite e pulizia collaudati; guestOpen attivo.")
    except Exception:
        if changed_flag:
            r=db.get(flag_url,headers={"X-Firebase-ETag":"true"},timeout=15)
            if r.status_code==200 and r.json() is True and r.headers.get("ETag"):
                check_response(db.put(flag_url,headers={"If-Match":r.headers["ETag"]},json=previous,timeout=15),"flag_rollback")
        if changed_provider and previous is not True:
            toggle_provider(admin,False)
        raise
    finally:
        if token:
            r=requests.post(AUTH+"delete",params=params,headers=headers,json={"idToken":token},timeout=20)
            if r.status_code!=200:print("Community: pulizia account di prova non confermata.",file=sys.stderr)

def self_test():
    assert not enabled({})
    assert not enabled({"signIn":{"anonymous":{"enabled":False}}})
    assert enabled({"signIn":{"anonymous":{"enabled":True}}})
    assert MASK=="signIn.anonymous.enabled"
    assert cm.PROJECT=="che-si-fa-community"
    print("Configurazione mirata: test superati.")

if __name__=="__main__":
    try:
        if "--self-test" in sys.argv:self_test()
        else:run()
    except Exception as exc:
        # Non mostrare URL, token, account, messaggi o payload dei fornitori.
        msg=str(exc)
        safe=msg if type(exc) is RuntimeError and re.fullmatch(r"[a-z_]+(?:_[1-5][0-9]{2})?",msg) else "internal_or_network_error"
        print("Community: attivazione non completata: "+safe,file=sys.stderr)
        raise SystemExit(1)
