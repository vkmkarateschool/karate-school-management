const CACHE_TTL = 21600;
const SHEET_SCHEMA_VERSION = '16'; // Increment when SCHEMAS changes.
const SCHEMAS = {
  Users:['user_id','username','password_hash','password_salt','role','reference_id','must_change_password'],
  Branches:['branch_id','branch_name','location','contact_number'],
  Masters:['master_id','name','belt_rank','phone','email','branch_id','father_name','aadhaar_last4','photo_file_id'],
  Master_Branches:['master_id','branch_id'],
  Students:['student_id','name','age','belt_rank','phone','branch_id','master_id','join_date','father_name','mother_name','aadhaar_last4','photo_file_id','date_of_birth','address','state','gender','pincode'],
  Attendance:['attendance_id','student_id','month_year','attendance_days','total_classes'],
  Daily_Attendance:['attendance_id','student_id','attendance_date','attendance_status'],
  Fees:['fee_id','student_id','month_year','fee_amount','fee_status','payment_date'],
  Tournaments:['tournament_id','name','event_date','location','registration_deadline','tournament_fee','travel_fee','kata_fee','kumite_fee','team_kata_fee','team_kumite_fee','team_kata_participants','team_kumite_participants'],
  Tournament_Brochures:['brochure_id','branch_id','tournament_id','kata_fee','kumite_fee','team_kata_fee','team_kata_participants','team_kumite_fee','team_kumite_participants'],
  Tournament_Registrations:['registration_id','tournament_id','student_id','categories','event_fee','travel_fee','total_fee','include_travel','fee_status','weight'],
  Belt_Gradings:['grading_id','student_id','grading_date','previous_belt','target_belt','awarded_belt','result','grading_fee','fee_status'],
  Grading_Sessions:['session_id','grading_date','location'],
  Belt_Brochures:['brochure_id','branch_id','white_fee','yellow_fee','orange_fee','green_fee','blue_fee','purple_fee','brown_i_fee','brown_ii_fee','black_fee'],
  Custom_Belts:['belt_id','belt_name','sort_order'],
  Belt_Brochure_Items:['item_id','branch_id','belt_id','belt_fee'],
  Belt_Grading_Registrations:['registration_id','session_id','student_id','previous_belt','target_belt','awarded_belt','result','grading_fee','fee_status'],
  Password_Requests:['request_id','student_id','mobile','master_id','created_at','status']
};
const BELT_LEVELS = ['White','Yellow','Orange','Green','Blue','Purple','Brown I','Brown II','Black'];
const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana',
  'Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur',
  'Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana',
  'Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'
];
const BELT_PRICE_FIELDS = {
  'White':'white_fee',
  'Yellow':'yellow_fee',
  'Orange':'orange_fee',
  'Green':'green_fee',
  'Blue':'blue_fee',
  'Purple':'purple_fee',
  'Brown I':'brown_i_fee',
  'Brown II':'brown_ii_fee',
  'Black':'black_fee'
};
const TOURNAMENT_CATEGORIES = ['Kata','Kumite','Team Kata','Team Kumite'];
const TOURNAMENT_PRICE_FIELDS = {
  'Kata':'kata_fee',
  'Kumite':'kumite_fee',
  'Team Kata':'team_kata_fee',
  'Team Kumite':'team_kumite_fee'
};
const SEQUENTIAL_ID_CONFIG = {
  Branches:{field:'branch_id',prefix:'VKMB'},
  Masters:{field:'master_id',prefix:'VKMM'},
  Students:{field:'student_id',prefix:'VKMS'}
};

function doGet(e) { return handleRequest(e.parameter || {}, false); }
function doPost(e) {
  let body = {};
  try { body = e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {}; } catch (_) {}
  return handleRequest(body, true);
}

function handleRequest(p) {
  try {
    ensureSheetInitialized();
    const action = p.action || 'status';
    if (action === 'login') return json(true, login(p.username, p.password, p.role));
    if (action === 'requestPasswordReset') return requestStudentPasswordReset(p.mobile);

    const session = validateToken(p.token);
    if (!session) return json(false, null, 'Invalid or expired session');
    if (action === 'changePassword') return changePassword(p.token, session, p);
    if (action === 'selectProfile') return selectProfile(p.token, session, p.profile_id, p.branch_id);
    if (session.must_change_password) return json(false, null, 'Change your temporary password before continuing');

    switch (action) {
      case 'status': return json(true, {status:'OK'});
      case 'adminDashboard': if (session.role !== 'Admin') deny(); return adminDashboard();
      case 'branches': if (session.role !== 'Admin') deny(); return json(true, {data:readAll('Branches')});
      case 'masters': if (session.role !== 'Admin') deny(); return json(true, {data:mastersWithBranches()});
      case 'students':
        if (session.role === 'Admin') return json(true, {data:readAll('Students')});
        if (session.role === 'Master') {
          requireSelectedProfile(session);
          return json(true, {data:readAll('Students').filter(s => s.master_id === session.reference_id && s.branch_id === session.branch_id)});
        }
        deny();
      case 'attendance':
      case 'dailyAttendance': return json(true, {data:readManagedDailyAttendance(session,p.attendance_date)});
      case 'fees': return json(true, {data:readManagedMonthlyRecords('Fees', session,p.month_year)});
      case 'tournaments': return json(true, {data:readAll('Tournaments').sort((left,right)=>left.event_date.localeCompare(right.event_date))});
      case 'tournamentBrochures': return json(true, {data:readManagedTournamentBrochures(session)});
      case 'tournamentRegistrations': return json(true, {data:readManagedTournamentRegistrations(session)});
      case 'beltGradings': return json(true, {data:readManagedBeltGradings(session)});
      case 'gradingSessions': return json(true, {data:readAll('Grading_Sessions').sort((left,right)=>left.grading_date.localeCompare(right.grading_date))});
      case 'gradingRegistrations': return json(true, {data:readManagedGradingRegistrations(session)});
      case 'beltBrochures': return json(true, {data:readManagedBeltBrochures(session)});
      case 'masterDashboard':
        if (session.role !== 'Master') deny();
        requireSelectedProfile(session);
        const master = readAll('Masters').find(m => m.master_id === session.reference_id);
        if (!master) throw new Error('Master profile not found');
        const masterStudents = readAll('Students').filter(s=>s.master_id===master.master_id && s.branch_id===session.branch_id);
        return json(true, {profile:master, branch:getById('Branches','branch_id',session.branch_id), students:masterStudents, resetRequests:getPendingPasswordRequests(master.master_id,session.branch_id)});
      case 'studentDashboard':
        if (session.role !== 'Student') deny();
        requireSelectedProfile(session);
        const student = getById('Students','student_id',session.reference_id);
        if (!student) throw new Error('Student profile not found');
        return json(true, {profile:student, branch:getById('Branches','branch_id',student.branch_id), master:getById('Masters','master_id',student.master_id), attendance:readAll('Daily_Attendance').filter(a=>a.student_id===student.student_id).sort((left,right)=>right.attendance_date.localeCompare(left.attendance_date)), attendance_summary:readAll('Attendance').filter(a=>a.student_id===student.student_id), fees:readAll('Fees').filter(fee=>fee.student_id===student.student_id)});
      case 'saveBranch': if (session.role !== 'Admin') deny(); return json(true, {data:upsert('Branches','branch_id',p.branch_id, {branch_name:p.branch_name,location:p.location,contact_number:p.contact_number})});
      case 'deleteBranch': if (session.role !== 'Admin') deny(); deleteBranch(p.branch_id); return json(true);
      case 'saveMaster': if (session.role !== 'Admin') deny(); return json(true, saveMaster(p));
      case 'deleteMaster': if (session.role !== 'Admin') deny(); deleteMaster(p.master_id); return json(true);
      case 'saveStudent':
        if (session.role !== 'Admin') deny();
        return json(true, saveStudent(p));
      case 'createStudent':
        if (session.role !== 'Master') deny();
        requireSelectedProfile(session);
        const ownMaster = getById('Masters','master_id',session.reference_id);
        if (!ownMaster) throw new Error('Master profile not found');
        return json(true, saveStudent({...p, student_id:'', branch_id:session.branch_id, master_id:ownMaster.master_id}));
      case 'updateStudent':
        if (session.role !== 'Master') deny();
        requireSelectedProfile(session);
        const existing = getById('Students','student_id',p.student_id);
        if (!existing || existing.master_id !== session.reference_id || existing.branch_id !== session.branch_id) deny();
        return json(true, saveStudent({...p, branch_id:session.branch_id, master_id:existing.master_id}));
      case 'resetPassword': return json(true, resetPassword(session, p));
      case 'uploadProfilePhoto': return uploadProfilePhoto(session, p);
      case 'profilePhoto': return getProfilePhoto(session, p);
      case 'deleteStudent': return json(true, deleteStudentRecord(session,p.student_id));
      case 'saveAttendance': return json(true, {data:saveAttendance(session,p)});
      case 'saveDailyAttendance': return json(true, {data:saveDailyAttendanceBatch(session,p)});
      case 'saveMonthlyFees': return json(true, {data:saveMonthlyFeesBatch(session,p)});
      case 'saveFee': return json(true, {data:saveFee(session,p)});
      case 'saveTournament': if (session.role !== 'Admin') deny(); return json(true, {data:saveTournament(p)});
      case 'deleteTournament': if (session.role !== 'Admin') deny(); deleteTournament(p.tournament_id); return json(true);
      case 'saveTournamentBrochure': return json(true, {data:saveTournamentBrochure(session,p)});
      case 'saveTournamentRegistration': return json(true, {data:saveTournamentRegistration(session,p)});
      case 'deleteTournamentRegistration': deleteTournamentRegistration(session,p.registration_id); return json(true);
      case 'saveBeltGrading': if (session.role !== 'Admin') deny(); return json(true, {data:saveBeltGrading(p)});
      case 'deleteBeltGrading': if (session.role !== 'Admin') deny(); deleteBeltGrading(p.grading_id); return json(true);
      case 'saveGradingSession': if (session.role !== 'Admin') deny(); return json(true, {data:saveGradingSession(p)});
      case 'deleteGradingSession': if (session.role !== 'Admin') deny(); deleteGradingSession(p.session_id); return json(true);
      case 'saveGradingRegistration': return json(true, {data:saveGradingRegistration(session,p)});
      case 'deleteGradingRegistration': deleteGradingRegistration(session,p.registration_id); return json(true);
      case 'saveBeltBrochure': return json(true, {data:saveBeltBrochure(session,p)});
      case 'addBeltLevel': return json(true, {data:addBeltLevel(session,p)});
      case 'deleteBeltLevel': deleteBeltLevel(session,p.belt_id); return json(true);
      default: throw new Error('Unknown action: ' + action);
    }
  } catch (err) { return json(false, null, err.message || String(err)); }
}

function login(username, password, requestedRole) {
  const loginId = String(username || '').trim();
  const passwordValue = String(password || '');
  const role = String(requestedRole || '').trim();
  if (role && ['Admin','Master','Student'].indexOf(role) < 0) throw new Error('Select a valid account type');
  const mobile = normalizeMobile(loginId);
  const candidates = readAll('Users').filter(user => {
    if (role && user.role !== role) return false;
    if (user.role === 'Admin') return user.username === loginId;
    return mobile && (user.role === 'Master' || user.role === 'Student') && normalizeMobile(user.username) === mobile;
  });
  const matches = candidates.filter(user => verifyPassword(user, passwordValue));
  if (!matches.length) throw new Error('Invalid mobile number/username or password');
  if (candidates.filter(user => user.role === matches[0].role).length > 1) {
    throw new Error('Duplicate login accounts exist for this mobile number and role. Ask an Admin to remove duplicates.');
  }
  if (matches.length > 1) throw new Error('Multiple user accounts match this login. Ask your admin to remove duplicate Users rows.');

  const user = matches[0];
  const profiles = user.role === 'Admin' ? [] : getLoginProfiles(user);
  if (user.role !== 'Admin' && !profiles.length) {
    throw new Error(`No ${user.role.toLowerCase()} profile is linked to this mobile number`);
  }
  const referenceId = profiles.length === 1 ? profiles[0].profile_id : '';
  const branchId = user.role === 'Master' && profiles.length === 1 ? profiles[0].branch_id : '';
  const token = Utilities.base64EncodeWebSafe(Utilities.getUuid() + ':' + Date.now()).replace(/=/g,'');
  const mustChangePassword = user.role !== 'Admin' && isTrue(user.must_change_password);
  const session = {user_id:user.user_id, role:user.role, reference_id:referenceId, must_change_password:mustChangePassword};
  if (user.role === 'Master') session.branch_id = branchId;
  if (user.role === 'Master' || user.role === 'Student') session.mobile = mobile;
  CacheService.getScriptCache().put('session:' + token, JSON.stringify(session), CACHE_TTL);
  return {
    user:{user_id:user.user_id,username:user.username,role:user.role,reference_id:referenceId,branch_id:branchId,token:token,must_change_password:mustChangePassword},
    profiles:profiles
  };
}
function getLoginProfiles(user) {
  const branches = readAll('Branches');
  if (user.role === 'Master') {
    const masters = readAll('Masters')
      .filter(profile => normalizeMobile(profile.phone) === normalizeMobile(user.username) && profile.master_id)
    const masterIds = masters.map(profile=>profile.master_id);
    return readAll('Master_Branches')
      .filter(link=>masterIds.indexOf(link.master_id)>=0)
      .map(link => {
        const profile = masters.find(item=>item.master_id===link.master_id);
        const branch = branches.find(item => item.branch_id === link.branch_id);
        return {
          profile_id:link.master_id,
          branch_id:link.branch_id,
          name:profile.name,
          description:'Branch: ' + (branch ? branch.branch_name : link.branch_id)
        };
      });
  }
  if (user.role === 'Student') {
    return readAll('Students')
      .filter(profile => normalizeMobile(profile.phone) === normalizeMobile(user.username) && profile.student_id)
      .map(profile => {
        const branch = branches.find(item => item.branch_id === profile.branch_id);
        return {
          profile_id:profile.student_id,
          name:profile.name,
          description:'Student ID: ' + profile.student_id + (branch ? ' | Branch: ' + branch.branch_name : '')
        };
      });
  }
  return [];
}
function normalizeMobile(value) { return String(value || '').replace(/\D/g, ''); }
function selectProfile(token, session, profileId, branchId) {
  const id = String(profileId || '');
  let profile;
  let selectedBranchId = '';
  if (session.role === 'Master') {
    profile = getById('Masters', 'master_id', id);
    selectedBranchId = String(branchId || '');
    if (!readAll('Master_Branches').some(link=>link.master_id===id && link.branch_id===selectedBranchId)) deny();
  }
  else if (session.role === 'Student') profile = getById('Students', 'student_id', id);
  else deny();

  if (!profile || normalizeMobile(profile.phone) !== session.mobile) deny();
  session.reference_id = id;
  if (session.role === 'Master') session.branch_id = selectedBranchId;
  CacheService.getScriptCache().put('session:' + token, JSON.stringify(session), CACHE_TTL);
  return json(true, {reference_id:id, branch_id:session.branch_id || ''});
}
function validateToken(token) {
  if (!token) return null;
  const raw = CacheService.getScriptCache().get('session:' + token);
  if (!raw) return null;
  const session = JSON.parse(raw);
  const user = getById('Users', 'user_id', session.user_id);
  if (!user) return null;
  session.must_change_password = user.role !== 'Admin' && isTrue(user.must_change_password);
  return session;
}
function deny() { throw new Error('Access denied'); }
function requireSelectedProfile(session) {
  if (!session.reference_id) deny();
  if (session.role === 'Master' && (!session.branch_id || !masterHasBranch(session.reference_id,session.branch_id))) deny();
}

function hashPassword(password, salt) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  return bytes.map(byte => ('0' + (byte & 255).toString(16)).slice(-2)).join('');
}
function verifyPassword(user, password) {
  return !!user.password_hash && !!user.password_salt && hashPassword(password, user.password_salt) === user.password_hash;
}
function isTrue(value) { return value === true || String(value).toLowerCase() === 'true'; }
function generateTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid(),
    Utilities.Charset.UTF_8
  );
  return bytes.slice(0, 8).map(byte => alphabet[(byte & 255) % alphabet.length]).join('');
}
function changePassword(token, session, p) {
  const user = getById('Users', 'user_id', session.user_id);
  if (!user || !verifyPassword(user, p.current_password)) throw new Error('Current password is incorrect');
  const password = String(p.new_password || '');
  if (password.length < 8) throw new Error('New password must be at least 8 characters');
  if (password === String(p.current_password || '')) throw new Error('Choose a password different from the current password');
  const salt = Utilities.getUuid() + Utilities.getUuid();
  upsert('Users', 'user_id', user.user_id, {
    password_hash:hashPassword(password, salt),
    password_salt:salt,
    must_change_password:'FALSE'
  });
  session.must_change_password = false;
  CacheService.getScriptCache().put('session:' + token, JSON.stringify(session), CACHE_TTL);
  return json(true, {must_change_password:false});
}
function saveMaster(p) {
  validateMobile(p.phone, 'Master mobile number');
  validateAadhaarLastFour(p.aadhaar_last4);
  const requestedBranches = normalizeMasterBranchIds(p);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let profile;
  let branchIds;
  let preservedBranchIds = [];
  try {
    const masters = readAll('Masters');
    const normalizedPhone = normalizeMobile(p.phone);
    const phoneMatches = masters.filter(master=>normalizeMobile(master.phone)===normalizedPhone);
    if (phoneMatches.length > 1) throw new Error('Duplicate Master profiles remain; run the latest sheet migration before saving.');
    let existing = null;
    if (p.master_id) {
      existing = masters.find(master=>master.master_id===String(p.master_id));
      if (!existing) throw new Error('Master profile not found');
      if (phoneMatches.some(master=>master.master_id!==existing.master_id)) {
        throw new Error('A Master with this mobile number already exists. Edit that Master profile instead.');
      }
    } else {
      existing = phoneMatches[0] || null;
    }
    branchIds = requestedBranches;
    if (existing && !p.master_id) {
      const currentBranchIds = readAll('Master_Branches')
        .filter(link=>link.master_id===existing.master_id)
        .map(link=>link.branch_id);
      branchIds = uniqueValues(currentBranchIds.concat(requestedBranches));
    }
    if (existing) {
      const assignedBranchIds = uniqueValues(readAll('Students')
        .filter(student=>student.master_id===existing.master_id)
        .map(student=>student.branch_id));
      if (p.master_id) preservedBranchIds = assignedBranchIds.filter(branchId=>branchIds.indexOf(branchId)<0);
      branchIds = uniqueValues(branchIds.concat(assignedBranchIds));
    }
    const values = {
      name:p.name || (existing && existing.name) || '',
      belt_rank:p.belt_rank || (existing && existing.belt_rank) || '',
      phone:String(p.phone).trim(),
      email:p.email || (existing && existing.email) || '',
      branch_id:branchIds[0],
      father_name:p.father_name || (existing && existing.father_name) || '',
      aadhaar_last4:p.aadhaar_last4 || (existing && existing.aadhaar_last4) || '',
      photo_file_id:existing && existing.photo_file_id || ''
    };
    profile = upsertLocked('Masters','master_id',existing ? existing.master_id : '',values);
    replaceMasterBranchLinks(profile.master_id,branchIds);
  } finally {
    lock.releaseLock();
  }
  profile.branch_ids = branchIds;
  return {
    data:profile,
    credentials:ensureUserAccount('Master', profile.phone),
    preserved_branch_ids:preservedBranchIds
  };
}
function normalizeMasterBranchIds(p) {
  const requested = Array.isArray(p.branch_ids) ? p.branch_ids : (p.branch_id ? [p.branch_id] : []);
  const branchIds = uniqueValues(requested.map(value=>String(value || '').trim()).filter(Boolean));
  if (!branchIds.length) throw new Error('Select at least one branch for the Master');
  const knownBranchIds = readAll('Branches').map(branch=>branch.branch_id);
  if (branchIds.some(branchId=>knownBranchIds.indexOf(branchId)<0)) throw new Error('Select valid branches');
  return branchIds;
}
function uniqueValues(values) {
  const seen = Object.create(null);
  return values.filter(value=>{
    if (seen[value]) return false;
    seen[value] = true;
    return true;
  });
}
function replaceMasterBranchLinks(masterId,branchIds) {
  const links = readAll('Master_Branches').filter(link=>link.master_id!==masterId);
  branchIds.forEach(branchId=>links.push({master_id:masterId,branch_id:branchId}));
  writeSheetRecords('Master_Branches',links);
}
function mastersWithBranches() {
  const links = readAll('Master_Branches');
  return readAll('Masters').map(master=>{
    const branchIds = uniqueValues(links.filter(link=>link.master_id===master.master_id).map(link=>link.branch_id));
    return {...master,branch_ids:branchIds};
  });
}
function deleteMaster(masterId) {
  const master = getById('Masters','master_id',masterId);
  if (!master) throw new Error('Master not found');
  if (readAll('Students').some(student=>student.master_id===master.master_id)) {
    throw new Error('Reassign or delete this Master\'s students before deleting the Master');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    deleteById('Masters','master_id',master.master_id);
    writeSheetRecords('Master_Branches',readAll('Master_Branches').filter(link=>link.master_id!==master.master_id));
    const remaining = readAll('Masters').filter(item=>normalizeMobile(item.phone)===normalizeMobile(master.phone));
    const users = readAll('Users').filter(user=>user.role==='Master' && normalizeMobile(user.username)===normalizeMobile(master.phone));
    if (remaining.length) {
      users.forEach(user=>upsertLocked('Users','user_id',user.user_id,{reference_id:remaining[0].master_id}));
    } else {
      users.forEach(user=>deleteById('Users','user_id',user.user_id));
    }
  } finally {
    lock.releaseLock();
  }
}
function deleteStudentRecord(session, studentId) {
  const id = String(studentId || '');
  if (!id) throw new Error('Student ID is required');
  const student = getById('Students','student_id',id);
  if (!student) throw new Error('Student not found');
  if (session.role === 'Master') {
    requireSelectedProfile(session);
    if (student.master_id !== session.reference_id || student.branch_id !== session.branch_id) deny();
  } else if (session.role !== 'Admin') {
    deny();
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    deleteById('Students','student_id',id);
    writeSheetRecords('Attendance',readAll('Attendance').filter(record=>record.student_id!==id));
    writeSheetRecords('Daily_Attendance',readAll('Daily_Attendance').filter(record=>record.student_id!==id));
    writeSheetRecords('Fees',readAll('Fees').filter(record=>record.student_id!==id));
    writeSheetRecords('Tournament_Registrations',readAll('Tournament_Registrations').filter(record=>record.student_id!==id));
    writeSheetRecords('Belt_Grading_Registrations',readAll('Belt_Grading_Registrations').filter(record=>record.student_id!==id));
    writeSheetRecords('Password_Requests',readAll('Password_Requests').filter(record=>record.student_id!==id));

    const remainingStudents = readAll('Students').filter(profile=>normalizeMobile(profile.phone)===normalizeMobile(student.phone));
    if (!remainingStudents.length) {
      readAll('Users')
        .filter(user=>user.role==='Student' && normalizeMobile(user.username)===normalizeMobile(student.phone))
        .forEach(user=>deleteById('Users','user_id',user.user_id));
    }

    if (student.photo_file_id) {
      try { DriveApp.getFileById(student.photo_file_id).setTrashed(true); } catch (error) {
        Logger.log('Could not trash deleted student profile photo ' + student.photo_file_id + ': ' + error.message);
      }
    }
  } finally {
    lock.releaseLock();
  }
  return {data:{student_id:id}};
}
function deleteBranch(branchId) {
  const id = String(branchId || '');
  if (readAll('Students').some(student=>student.branch_id===id) ||
      readAll('Master_Branches').some(link=>link.branch_id===id)) {
    throw new Error('Remove this branch from all Master profiles and reassign or delete its students before deleting the branch');
  }
  deleteById('Branches','branch_id',id);
}
function saveStudent(p) {
  validateMobile(p.phone, 'Student mobile number');
  validateAadhaarLastFour(p.aadhaar_last4);
  const gender = String(p.gender || '').trim();
  if (['Male','Female','Transgender'].indexOf(gender)<0) {
    throw new Error('Select Male, Female, or Transgender for student gender');
  }
  const existing = p.student_id ? getById('Students', 'student_id', p.student_id) : null;
  const state = String(p.state || (existing && existing.state) || '').trim();
  const existingState=String(existing && existing.state || '').trim();
  if (INDIAN_STATES_AND_UTS.indexOf(state)<0 && !(existingState && state===existingState)) {
    throw new Error('Select a valid Indian State or Union Territory');
  }
  const pincode = String(p.pincode===undefined ? (existing && existing.pincode || '') : p.pincode).trim();
  if (!/^\d{6}$/.test(pincode)) throw new Error('Enter a valid 6-digit pincode');
  const selectedBranch = readAll('Branches').find(branch=>branch.branch_id===String(p.branch_id || ''));
  const isInactiveBranch = selectedBranch && String(selectedBranch.branch_name || '').trim().toLowerCase()==='inactive';
  if (p.master_id ? !masterHasBranch(p.master_id,p.branch_id) : !isInactiveBranch) {
    throw new Error('Select a Master assigned to this branch');
  }
  const dateOfBirth = String(p.date_of_birth || (existing && existing.date_of_birth) || '');
  if (!dateOfBirth) throw new Error('Date of birth is required to calculate age');
  const age = calculateStudentAge(dateOfBirth);
  const profile = upsert('Students', 'student_id', p.student_id, {
    name:p.name, age:age, date_of_birth:dateOfBirth, belt_rank:p.belt_rank, phone:p.phone, branch_id:p.branch_id,
    master_id:p.master_id, join_date:p.join_date, father_name:p.father_name,
    mother_name:p.mother_name, aadhaar_last4:p.aadhaar_last4, address:p.address, state:state, gender:gender, pincode:pincode
  });
  return {data:profile, credentials:ensureUserAccount('Student', profile.phone)};
}
function readManagedDailyAttendance(session,attendanceDate) {
  let records = readAll('Daily_Attendance');
  if (session.role === 'Master') {
    requireSelectedProfile(session);
    const studentIds = readAll('Students')
      .filter(student=>student.master_id===session.reference_id && student.branch_id===session.branch_id)
      .map(student=>student.student_id);
    records = records.filter(record=>studentIds.indexOf(record.student_id)>=0);
  } else if (session.role !== 'Admin') {
    deny();
  }
  if (attendanceDate) {
    const date = validateAttendanceDate(attendanceDate);
    records = records.filter(record=>record.attendance_date===date);
  }
  return records.sort((left,right)=>right.attendance_date.localeCompare(left.attendance_date));
}
function readManagedMonthlyRecords(name,session,monthYear) {
  let records;
  if (session.role === 'Admin') {
    records = readAll(name);
  } else if (session.role === 'Master') {
    requireSelectedProfile(session);
    const studentIds = readAll('Students')
      .filter(student=>student.master_id===session.reference_id && student.branch_id===session.branch_id)
      .map(student=>student.student_id);
    records = readAll(name).filter(record=>studentIds.indexOf(record.student_id)>=0);
  } else {
    deny();
  }
  if (monthYear) {
    const month = validateMonthYear(monthYear);
    records = records.filter(record=>record.month_year===month);
  }
  return records;
}
function readManagedBeltGradings(session) {
  const students = getStudentsVisibleToSession(session);
  const studentById = Object.create(null);
  students.forEach(student=>{studentById[student.student_id]=student;});
  return readAll('Belt_Gradings')
    .filter(record=>studentById[record.student_id])
    .map(record=>({...record,student_name:studentById[record.student_id].name}))
    .sort((left,right)=>right.grading_date.localeCompare(left.grading_date));
}
function getStudentsVisibleToSession(session) {
  if (session.role === 'Admin') {
    return readAll('Students');
  }
  if (session.role === 'Master') {
    requireSelectedProfile(session);
    return readAll('Students').filter(student=>
      student.master_id===session.reference_id && student.branch_id===session.branch_id
    );
  }
  if (session.role === 'Student') {
    requireSelectedProfile(session);
    return readAll('Students').filter(student=>student.student_id===session.reference_id);
  }
  deny();
}
function readManagedGradingRegistrations(session) {
  const students = getStudentsVisibleToSession(session);
  const studentById = Object.create(null);
  const sessionsById = Object.create(null);
  const branchesById = Object.create(null);
  students.forEach(student=>{studentById[student.student_id]=student;});
  readAll('Grading_Sessions').forEach(record=>{sessionsById[record.session_id]=record;});
  readAll('Branches').forEach(branch=>{branchesById[branch.branch_id]=branch;});
  return readAll('Belt_Grading_Registrations')
    .filter(record=>studentById[record.student_id] && sessionsById[record.session_id])
    .map(record=>{
      const student = studentById[record.student_id];
      const gradingSession = sessionsById[record.session_id];
      return {
        ...record,
        student_name:student.name,
        branch_id:student.branch_id,
        branch_name:branchesById[student.branch_id]?.branch_name || '-',
        father_name:student.father_name || '',
        gender:student.gender || '',
        grading_date:gradingSession.grading_date,
        location:gradingSession.location
      };
    })
    .sort((left,right)=>right.grading_date.localeCompare(left.grading_date));
}
function readManagedTournamentRegistrations(session) {
  const students = getStudentsVisibleToSession(session);
  const studentById = Object.create(null);
  const tournamentsById = Object.create(null);
  const branchesById = Object.create(null);
  students.forEach(student=>{studentById[student.student_id]=student;});
  readAll('Tournaments').forEach(record=>{tournamentsById[record.tournament_id]=record;});
  readAll('Branches').forEach(branch=>{branchesById[branch.branch_id]=branch;});
  return readAll('Tournament_Registrations')
    .filter(record=>studentById[record.student_id] && tournamentsById[record.tournament_id])
    .map(record=>{
      const student = studentById[record.student_id];
      const tournament = tournamentsById[record.tournament_id];
      return {
        ...record,
        categories:String(record.categories || '').split('|').filter(Boolean),
        include_travel:String(record.include_travel).toLowerCase()==='true',
        student_name:student.name,
        branch_name:branchesById[student.branch_id]?.branch_name || '-',
        father_name:student.father_name || '',
        gender:student.gender || '',
        date_of_birth:student.date_of_birth || '',
        age:student.age || '',
        tournament_name:tournament.name,
        event_date:tournament.event_date,
        location:tournament.location
      };
    })
    .sort((left,right)=>right.event_date.localeCompare(left.event_date));
}
function readManagedTournamentBrochures(session) {
  let branches;
  if (session.role==='Admin') {
    branches=readAll('Branches');
  } else if (session.role==='Master') {
    requireSelectedProfile(session);
    const branch=getById('Branches','branch_id',session.branch_id);
    if (!branch) throw new Error('Selected branch not found');
    branches=[branch];
  } else if (session.role==='Student') {
    requireSelectedProfile(session);
    const student=getById('Students','student_id',session.reference_id);
    if (!student) throw new Error('Student profile not found');
    const branch=getById('Branches','branch_id',student.branch_id);
    if (!branch) throw new Error('Student branch not found');
    branches=[branch];
  } else {
    deny();
  }
  const branchById=Object.create(null);
  const tournamentById=Object.create(null);
  branches.forEach(branch=>{branchById[branch.branch_id]=branch;});
  readAll('Tournaments').forEach(tournament=>{tournamentById[tournament.tournament_id]=tournament;});
  return readAll('Tournament_Brochures')
    .filter(record=>branchById[record.branch_id] && tournamentById[record.tournament_id])
    .map(record=>({
      ...record,
      branch_name:branchById[record.branch_id].branch_name,
      tournament_name:tournamentById[record.tournament_id].name
    }));
}
function readManagedBeltBrochures(session) {
  let branches;
  if (session.role === 'Admin') {
    branches = readAll('Branches');
  } else if (session.role === 'Master') {
    requireSelectedProfile(session);
    const branch = getById('Branches','branch_id',session.branch_id);
    if (!branch) throw new Error('Selected branch not found');
    branches = [branch];
  } else if (session.role === 'Student') {
    requireSelectedProfile(session);
    const student = getById('Students','student_id',session.reference_id);
    if (!student) throw new Error('Student profile not found');
    const branch = getById('Branches','branch_id',student.branch_id);
    if (!branch) throw new Error('Student branch not found');
    branches = [branch];
  } else {
    deny();
  }
  const savedByBranch = Object.create(null);
  readAll('Belt_Brochures').forEach(brochure=>{savedByBranch[brochure.branch_id]=brochure;});
  const customBelts=getCustomBeltLevels();
  const customFees=readAll('Belt_Brochure_Items');
  const beltLevels=getAllBeltLevels();
  return branches.map(branch=>{
    const empty = {brochure_id:'',branch_id:branch.branch_id,branch_name:branch.branch_name};
    Object.keys(BELT_PRICE_FIELDS).forEach(level=>{empty[BELT_PRICE_FIELDS[level]]='';});
    const custom_belts=customBelts.map(belt=>{
      const fee=customFees.find(item=>item.branch_id===branch.branch_id && item.belt_id===belt.belt_id);
      return {...belt,belt_fee:fee?.belt_fee ?? ''};
    });
    return {
      ...empty,
      ...savedByBranch[branch.branch_id],
      branch_name:branch.branch_name,
      belt_levels:beltLevels,
      custom_belts:custom_belts
    };
  });
}
function saveGradingSession(p) {
  const gradingDate = validateAttendanceDate(p.grading_date);
  const location = String(p.location || '').trim();
  if (!location) throw new Error('Grading location is required');
  const sessionId = String(p.session_id || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (sessionId && !getById('Grading_Sessions','session_id',sessionId)) throw new Error('Grading announcement not found');
    return upsertLocked('Grading_Sessions','session_id',sessionId,{
      grading_date:gradingDate,
      location:location
    });
  } finally {
    lock.releaseLock();
  }
}
function deleteGradingSession(id) {
  const sessionId = String(id || '').trim();
  if (!sessionId) throw new Error('Grading announcement ID is required');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (readAll('Belt_Grading_Registrations').some(record=>record.session_id===sessionId)) {
      throw new Error('Remove student grading records before deleting this announcement');
    }
    deleteById('Grading_Sessions','session_id',sessionId);
  } finally {
    lock.releaseLock();
  }
}
function saveBeltBrochure(session,p) {
  if (session.role !== 'Admin' && session.role !== 'Master') deny();
  const branchId = String(p.branch_id || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const branch = getById('Branches','branch_id',branchId);
    if (!branch) throw new Error('Select a valid branch');
    if (session.role === 'Master') {
      requireSelectedProfile(session);
      if (branchId!==session.branch_id) deny();
    }
    const values = {branch_id:branchId};
    Object.keys(BELT_PRICE_FIELDS).forEach(level=>{
      const field = BELT_PRICE_FIELDS[level];
      const text = String(p[field] === null || p[field] === undefined ? '' : p[field]).trim();
      const amount = text==='' ? '' : Number(text);
      if (text!=='' && (!Number.isFinite(amount) || amount<0)) {
        throw new Error(`${level} belt fee must be a non-negative number`);
      }
      values[field]=amount;
    });
    const submittedCustomFees=p.custom_belt_fees && typeof p.custom_belt_fees==='object'
      ? p.custom_belt_fees
      : {};
    const existingCustomFees=readAll('Belt_Brochure_Items')
      .filter(item=>item.branch_id===branchId);
    getCustomBeltLevels().forEach(belt=>{
      const existingFee=existingCustomFees.find(item=>item.belt_id===belt.belt_id);
      const submitted=Object.prototype.hasOwnProperty.call(submittedCustomFees,belt.belt_id);
      if (!submitted && existingFee) return;
      const text=String(submitted ? submittedCustomFees[belt.belt_id] : '').trim();
      const amount=text==='' ? '' : Number(text);
      if (text!=='' && (!Number.isFinite(amount) || amount<0)) {
        throw new Error(`${belt.belt_name} belt fee must be a non-negative number`);
      }
      if (text!=='' || existingFee) {
        upsertLocked('Belt_Brochure_Items','item_id',existingFee?.item_id || '',{
          branch_id:branchId,
          belt_id:belt.belt_id,
          belt_fee:amount
        });
      }
    });
    const existing = readAll('Belt_Brochures').find(item=>item.branch_id===branchId);
    return upsertLocked('Belt_Brochures','brochure_id',existing?.brochure_id || '',values);
  } finally {
    lock.releaseLock();
  }
}
function addBeltLevel(session,p) {
  if (session.role!=='Admin' && session.role!=='Master') deny();
  if (session.role==='Master') requireSelectedProfile(session);
  const beltName=String(p.belt_name || '').trim().replace(/\s+/g,' ');
  if (!beltName) throw new Error('Belt name is required');
  if (beltName.length>50 || !/^[A-Za-z0-9][A-Za-z0-9 .'-]{0,49}$/.test(beltName)) {
    throw new Error('Enter a belt name using up to 50 letters, numbers, spaces, apostrophes, periods, or hyphens');
  }
  const normalized=normalizeBeltName(beltName);
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (getAllBeltLevels().some(level=>normalizeBeltName(level)===normalized)) {
      throw new Error('That belt already exists');
    }
    const customBelts=getCustomBeltLevels();
    const nextOrder=customBelts.reduce((maximum,belt)=>Math.max(maximum,Number(belt.sort_order)||0),0)+1;
    return upsertLocked('Custom_Belts','belt_id','',{belt_name:beltName,sort_order:nextOrder});
  } finally {
    lock.releaseLock();
  }
}
function deleteBeltLevel(session,id) {
  if (session.role!=='Admin' && session.role!=='Master') deny();
  if (session.role==='Master') requireSelectedProfile(session);
  const beltId=String(id || '').trim();
  if (!beltId) throw new Error('Belt ID is required');
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const belt=getById('Custom_Belts','belt_id',beltId);
    if (!belt) throw new Error('Custom belt not found');
    const isUsed=value=>normalizeBeltName(value)===normalizeBeltName(belt.belt_name);
    const studentUsesBelt=readAll('Students').some(student=>isUsed(student.belt_rank));
    const legacyGradingUsesBelt=readAll('Belt_Gradings').some(record=>
      [record.previous_belt,record.target_belt,record.awarded_belt].some(isUsed)
    );
    const registrationUsesBelt=readAll('Belt_Grading_Registrations').some(record=>
      [record.previous_belt,record.target_belt,record.awarded_belt].some(isUsed)
    );
    if (studentUsesBelt || legacyGradingUsesBelt || registrationUsesBelt) {
      throw new Error('This belt is in use by a student or grading record and cannot be removed');
    }
    readAll('Belt_Brochure_Items')
      .filter(item=>item.belt_id===beltId)
      .forEach(item=>deleteById('Belt_Brochure_Items','item_id',item.item_id));
    deleteById('Custom_Belts','belt_id',beltId);
  } finally {
    lock.releaseLock();
  }
}
function getCustomBeltLevels() {
  return readAll('Custom_Belts').sort((left,right)=>
    Number(left.sort_order)-Number(right.sort_order) || left.belt_name.localeCompare(right.belt_name)
  );
}
function getAllBeltLevels() {
  return BELT_LEVELS.concat(getCustomBeltLevels().map(belt=>belt.belt_name));
}
function normalizeBeltName(value) {
  const normalized=String(value || '').trim().replace(/\s*belt$/i,'').trim().toLowerCase();
  const aliases={'brown 1':'brown i','brown 2':'brown ii'};
  return aliases[normalized] || normalized;
}
function saveGradingRegistration(session,p) {
  if (session.role!=='Admin' && session.role!=='Master') deny();
  const studentId = String(p.student_id || '').trim();
  const sessionId = String(p.session_id || '').trim();
  const registrationId = String(p.registration_id || '').trim();
  const previousBelt = validateBeltLevel(p.previous_belt,'Current belt');
  const targetBelt = validateBeltLevel(p.target_belt,'Test belt');
  const result = String(p.result || '');
  const feeStatus = String(p.fee_status || 'Pending');
  if (['Scheduled','Passed','Failed'].indexOf(result)<0) throw new Error('Select Scheduled, Passed, or Failed');
  if (feeStatus!=='Paid' && feeStatus!=='Pending') throw new Error('Select Paid or Not paid for the belt-grading fee');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const student = getManagedStudent(session,studentId);
    const gradingSession = getById('Grading_Sessions','session_id',sessionId);
    if (!gradingSession) throw new Error('Select a valid grading announcement');
    const existing = registrationId
      ? getById('Belt_Grading_Registrations','registration_id',registrationId)
      : null;
    if (registrationId && !existing) throw new Error('Grading registration not found');
    if (existing && existing.student_id!==studentId) throw new Error('A grading registration cannot be moved to another student');
    if (existing) getManagedStudent(session,existing.student_id);
    if (!existing && validateBeltLevel(student.belt_rank,'student current belt')!==previousBelt) {
      throw new Error('Current belt must match the student profile');
    }
    const today = Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd');
    if (!existing && gradingSession.grading_date<today) throw new Error('Students can only be scheduled for an upcoming grading date');
    const duplicate = readAll('Belt_Grading_Registrations').find(record=>
      record.session_id===sessionId && record.student_id===studentId &&
      record.registration_id!==registrationId
    );
    if (duplicate) throw new Error('This student is already scheduled for the selected grading date');
    const brochure = readAll('Belt_Brochures').find(item=>item.branch_id===student.branch_id);
    const beltLevels=getAllBeltLevels();
    const previousIndex=beltLevels.indexOf(previousBelt);
    const targetIndex=beltLevels.indexOf(targetBelt);
    if (targetIndex<=previousIndex) throw new Error('Test belt must be above the student current belt');
    const customBelts=getCustomBeltLevels();
    const customBeltByName=Object.create(null);
    customBelts.forEach(belt=>{customBeltByName[belt.belt_name]=belt;});
    const customFeesByBeltId=Object.create(null);
    readAll('Belt_Brochure_Items')
      .filter(item=>item.branch_id===student.branch_id)
      .forEach(item=>{customFeesByBeltId[item.belt_id]=item.belt_fee;});
    let gradingFee=0;
    for (let index=previousIndex+1;index<=targetIndex;index++) {
      const level=beltLevels[index];
      const standardFeeField=BELT_PRICE_FIELDS[level];
      const customBelt=customBeltByName[level];
      const fee=standardFeeField
        ? brochure?.[standardFeeField]
        : customBelt ? customFeesByBeltId[customBelt.belt_id] : '';
      const priceText=String(fee===null || fee===undefined ? '' : fee).trim();
      const levelFee=priceText==='' ? NaN : Number(priceText);
      if (!Number.isFinite(levelFee) || levelFee<0) {
        throw new Error(`Set the ${level} belt price in the ${getById('Branches','branch_id',student.branch_id)?.branch_name || 'student'} branch brochure first`);
      }
      gradingFee+=levelFee;
    }
    const saved = upsertLocked('Belt_Grading_Registrations','registration_id',registrationId,{
      session_id:sessionId,
      student_id:studentId,
      previous_belt:previousBelt,
      target_belt:targetBelt,
      awarded_belt:result==='Passed' ? targetBelt : '',
      result:result,
      grading_fee:gradingFee,
      fee_status:feeStatus
    });
    if (result==='Passed' || (existing && existing.result==='Passed')) {
      syncStudentBeltRank(studentId,existing ? existing.previous_belt : previousBelt);
    }
    return saved;
  } finally {
    lock.releaseLock();
  }
}
function deleteGradingRegistration(session,id) {
  if (session.role!=='Admin' && session.role!=='Master') deny();
  const registrationId = String(id || '').trim();
  if (!registrationId) throw new Error('Grading registration ID is required');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existing = getById('Belt_Grading_Registrations','registration_id',registrationId);
    if (!existing) throw new Error('Grading registration not found');
    getManagedStudent(session,existing.student_id);
    deleteById('Belt_Grading_Registrations','registration_id',registrationId);
    if (existing.result==='Passed') syncStudentBeltRank(existing.student_id,existing.previous_belt);
  } finally {
    lock.releaseLock();
  }
}
function syncStudentBeltRank(studentId,fallbackBelt) {
  const sessionsById = Object.create(null);
  readAll('Grading_Sessions').forEach(record=>{sessionsById[record.session_id]=record;});
  const latestPass = readAll('Belt_Grading_Registrations')
    .filter(record=>record.student_id===studentId && record.result==='Passed')
    .sort((left,right)=>(sessionsById[right.session_id]?.grading_date || '').localeCompare(sessionsById[left.session_id]?.grading_date || ''))[0];
  const beltRank = latestPass ? latestPass.target_belt : fallbackBelt;
  if (beltRank) upsertLocked('Students','student_id',studentId,{belt_rank:beltRank});
}
function validateBeltLevel(value,label) {
  const normalized = normalizeBeltName(value);
  const belt = getAllBeltLevels().find(level=>normalizeBeltName(level)===normalized);
  if (!belt) throw new Error(`Select a valid ${label.toLowerCase()}`);
  return belt;
}
function saveTournament(p) {
  const name = String(p.name || '').trim();
  const location = String(p.location || '').trim();
  if (!name) throw new Error('Tournament name is required');
  if (!location) throw new Error('Tournament location is required');
  const eventDate = validateAttendanceDate(p.event_date);
  const registrationDeadline = validateAttendanceDate(p.registration_deadline);
  if (registrationDeadline > eventDate) throw new Error('Registration deadline cannot be after the tournament date');
  const travelFeeText = String(p.travel_fee === null || p.travel_fee === undefined ? '' : p.travel_fee).trim();
  const travelFee = travelFeeText==='' ? '' : Number(travelFeeText);
  if (travelFeeText!=='' && (!Number.isFinite(travelFee) || travelFee<0)) {
    throw new Error('Travel fee must be a non-negative number');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return upsertLocked('Tournaments','tournament_id',String(p.tournament_id || ''),{
      name:name,
      event_date:eventDate,
      location:location,
      registration_deadline:registrationDeadline,
      travel_fee:travelFee
    });
  } finally {
    lock.releaseLock();
  }
}
function saveTournamentBrochure(session,p) {
  if (session.role!=='Admin' && session.role!=='Master') deny();
  const tournamentId=String(p.tournament_id || '').trim();
  const branchId=String(p.branch_id || '').trim();
  if (!tournamentId) throw new Error('Tournament ID is required');
  if (!branchId) throw new Error('Branch is required');
  if (session.role==='Master') {
    requireSelectedProfile(session);
    if (branchId!==session.branch_id) deny();
  }
  if (!getById('Branches','branch_id',branchId)) throw new Error('Select a valid branch');
  if (!getById('Tournaments','tournament_id',tournamentId)) throw new Error('Select a valid tournament');
  const fees={};
  Object.keys(TOURNAMENT_PRICE_FIELDS).forEach(category=>{
    const field=TOURNAMENT_PRICE_FIELDS[category];
    const feeText=String(p[field]===null || p[field]===undefined ? '' : p[field]).trim();
    const fee=feeText==='' ? NaN : Number(feeText);
    if (!Number.isFinite(fee) || fee<0) throw new Error(`${category} fee must be a non-negative number`);
    fees[field]=fee;
  });
  const teamSizes={
    team_kata_participants:p.team_kata_participants,
    team_kumite_participants:p.team_kumite_participants
  };
  Object.keys(teamSizes).forEach(field=>{
    const countText=String(teamSizes[field]===null || teamSizes[field]===undefined ? '' : teamSizes[field]).trim();
    const count=countText==='' ? NaN : Number(countText);
    if (!Number.isInteger(count) || count<1) throw new Error('Team participant count must be a positive whole number');
    teamSizes[field]=count;
  });
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const records=readAll('Tournament_Brochures');
    const existing=records.find(record=>record.branch_id===branchId && record.tournament_id===tournamentId);
    const requestedId=String(p.brochure_id || '').trim();
    if (requestedId && existing && requestedId!==existing.brochure_id) {
      throw new Error('Tournament brochure ID does not match the selected branch and tournament');
    }
    if (requestedId && !existing) {
      const requested=getById('Tournament_Brochures','brochure_id',requestedId);
      if (requested && (requested.branch_id!==branchId || requested.tournament_id!==tournamentId)) {
        throw new Error('A tournament brochure cannot be moved to another branch or tournament');
      }
    }
    return upsertLocked('Tournament_Brochures','brochure_id',existing ? existing.brochure_id : '',{
      branch_id:branchId,
      tournament_id:tournamentId,
      ...fees,
      ...teamSizes
    });
  } finally {
    lock.releaseLock();
  }
}
function deleteTournament(id) {
  const tournamentId = String(id || '').trim();
  if (!tournamentId) throw new Error('Tournament ID is required');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (readAll('Tournament_Registrations').some(record=>record.tournament_id===tournamentId)) {
      throw new Error('Remove student registrations before deleting this tournament');
    }
    readAll('Tournament_Brochures')
      .filter(record=>record.tournament_id===tournamentId)
      .forEach(record=>deleteById('Tournament_Brochures','brochure_id',record.brochure_id));
    deleteById('Tournaments','tournament_id',tournamentId);
  } finally {
    lock.releaseLock();
  }
}
function saveTournamentRegistration(session,p) {
    if (session.role!=='Admin' && session.role!=='Master') deny();
    const registrationId = String(p.registration_id || '').trim();
    const tournamentId = String(p.tournament_id || '').trim();
    const studentId = String(p.student_id || '').trim();
    const categories = Array.isArray(p.categories) ? p.categories : [];
    const feeStatus = String(p.fee_status || 'Pending');
    const weightText=String(p.weight===null || p.weight===undefined ? '' : p.weight).trim();
    const weight=weightText==='' ? '' : Number(weightText);
    if (!categories.length || categories.some(category=>TOURNAMENT_CATEGORIES.indexOf(category)<0) ||
        new Set(categories).size!==categories.length) {
      throw new Error('Select one or more valid tournament categories');
    }
    if (feeStatus!=='Paid' && feeStatus!=='Pending') throw new Error('Select Paid or Not paid for the tournament fee');
    if (weightText!=='' && (!Number.isFinite(weight) || weight<=0)) {
      throw new Error('Tournament weight must be a positive number');
    }
    const includeTravel = p.include_travel===true || String(p.include_travel).toLowerCase()==='true';
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const student=getManagedStudent(session,studentId);
      const tournament = getById('Tournaments','tournament_id',tournamentId);
      if (!tournament) throw new Error('Select a valid tournament');
      const brochure=readAll('Tournament_Brochures').find(record=>
        record.branch_id===student.branch_id && record.tournament_id===tournamentId
      );
      if (!brochure) throw new Error('Set this student branch tournament brochure before registering');
      const existing = registrationId
        ? getById('Tournament_Registrations','registration_id',registrationId)
        : null;
      if (registrationId && !existing) throw new Error('Tournament registration not found');
      if (existing && existing.student_id!==studentId) throw new Error('A tournament registration cannot be moved to another student');
      if (!existing && tournament.registration_deadline<Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd')) {
        throw new Error('Registration deadline has passed');
      }
      const duplicate = readAll('Tournament_Registrations').find(record=>
        record.tournament_id===tournamentId && record.student_id===studentId &&
        record.registration_id!==registrationId
      );
      if (duplicate) throw new Error('This student is already registered for the selected tournament');
      const eventFee = categories.reduce((total,category)=>{
        const field=TOURNAMENT_PRICE_FIELDS[category];
        const participantField=category==='Team Kata' ? 'team_kata_participants'
          : category==='Team Kumite' ? 'team_kumite_participants'
          : '';
        if (participantField) {
          const participants=Number(brochure[participantField]);
          if (!Number.isInteger(participants) || participants<1) {
            throw new Error(`Set the fixed ${category} participant count in the tournament brochure`);
          }
        }
        const feeText=String(brochure[field] || '').trim();
        const fee=feeText==='' ? NaN : Number(feeText);
        if (!Number.isFinite(fee) || fee<0) throw new Error(`Set a valid ${category} fee for this tournament`);
        return total+fee;
      },0);
      const travelFeeText=String(tournament.travel_fee || '').trim();
      const travelFee=includeTravel ? (travelFeeText==='' ? NaN : Number(travelFeeText)) : 0;
      if (!Number.isFinite(travelFee) || travelFee<0) throw new Error('Set a valid travel fee before including it');
      return upsertLocked('Tournament_Registrations','registration_id',registrationId,{
        tournament_id:tournamentId,
        student_id:student.student_id,
        categories:categories.join('|'),
        event_fee:eventFee,
        travel_fee:travelFee,
        total_fee:eventFee+travelFee,
        include_travel:includeTravel ? 'TRUE' : 'FALSE',
        fee_status:feeStatus,
        weight:weight
      });
    } finally {
      lock.releaseLock();
    }
  }
function deleteTournamentRegistration(session,id) {
    if (session.role!=='Admin' && session.role!=='Master') deny();
    const registrationId=String(id || '').trim();
    if (!registrationId) throw new Error('Tournament registration ID is required');
    const lock=LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const existing=getById('Tournament_Registrations','registration_id',registrationId);
      if (!existing) throw new Error('Tournament registration not found');
      getManagedStudent(session,existing.student_id);
      deleteById('Tournament_Registrations','registration_id',registrationId);
    } finally {
      lock.releaseLock();
    }
}
function saveBeltGrading(p) {
  const studentId = String(p.student_id || '').trim();
  const student = getById('Students','student_id',studentId);
  if (!student) throw new Error('Select a valid student');
  const gradingDate = validateAttendanceDate(p.grading_date);
  const previousBelt = String(p.previous_belt || '').trim();
  const targetBelt = String(p.target_belt || '').trim();
  const result = String(p.result || '');
  const feeStatus = String(p.fee_status || '');
  const gradingFee = Number(p.grading_fee);
  if (!previousBelt) throw new Error('Current belt is required');
  if (!targetBelt) throw new Error('Target belt is required');
  if (['Scheduled','Passed','Failed'].indexOf(result)<0) throw new Error('Select Scheduled, Passed, or Failed');
  if (p.grading_fee===null || p.grading_fee===undefined ||
      String(p.grading_fee).trim()==='' || !Number.isFinite(gradingFee) || gradingFee<0) {
    throw new Error('Belt-grading fee must be a non-negative number');
  }
  if (feeStatus!=='Paid' && feeStatus!=='Pending') throw new Error('Select Paid or Not paid for the belt-grading fee');
  const awardedBelt = result==='Passed' ? String(p.awarded_belt || targetBelt).trim() : '';
  if (result==='Passed' && !awardedBelt) throw new Error('Awarded belt is required when the student passes');
  const gradingId = String(p.grading_id || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const saved = upsertLocked('Belt_Gradings','grading_id',gradingId,{
      student_id:studentId,
      grading_date:gradingDate,
      previous_belt:previousBelt,
      target_belt:targetBelt,
      awarded_belt:awardedBelt,
      result:result,
      grading_fee:gradingFee,
      fee_status:feeStatus
    });
    if (result==='Passed') upsertLocked('Students','student_id',studentId,{belt_rank:awardedBelt});
    return saved;
  } finally {
    lock.releaseLock();
  }
}
function deleteBeltGrading(id) {
  const gradingId = String(id || '').trim();
  if (!gradingId) throw new Error('Grading record ID is required');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    deleteById('Belt_Gradings','grading_id',gradingId);
  } finally {
    lock.releaseLock();
  }
}
function validateRosterBatch(session,records) {
  if (!Array.isArray(records) || !records.length) throw new Error('No student records were provided');
  const seen = Object.create(null);
  return records.map(record=>{
    if (!record || typeof record !== 'object') throw new Error('Invalid student record');
    const studentId = String(record.student_id || '');
    if (!studentId) throw new Error('A student is missing from the submitted records');
    if (seen[studentId]) throw new Error('A student appears more than once in the submitted records');
    seen[studentId] = true;
    return {record:record,student:getManagedStudent(session,studentId)};
  });
}
function saveDailyAttendanceBatch(session,p) {
  const attendanceDate = validateAttendanceDate(p.attendance_date);
  const entries = validateRosterBatch(session,p.records);
  entries.forEach(entry=>{
    const status = String(entry.record.attendance_status || '');
    if (['Present','Absent','Leave'].indexOf(status)<0) {
      throw new Error('Select Present, Absent, or Leave for every student');
    }
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existingByStudent = Object.create(null);
    const submittedIds = Object.create(null);
    entries.forEach(entry=>{submittedIds[entry.student.student_id]=true;});
    readAll('Daily_Attendance').forEach(record=>{
      if (record.attendance_date!==attendanceDate || !submittedIds[record.student_id]) return;
      if (existingByStudent[record.student_id]) throw new Error('Duplicate daily attendance records exist for ' + record.student_id);
      existingByStudent[record.student_id] = record;
    });
    const changes = entries.map(entry=>{
      const existing = existingByStudent[entry.student.student_id];
      return {
        id:existing ? existing.attendance_id : '',
        values:{
        student_id:entry.student.student_id,
        attendance_date:attendanceDate,
        attendance_status:String(entry.record.attendance_status)
        }
      };
    });
    return upsertBatchLocked('Daily_Attendance','attendance_id',changes);
  } finally {
    lock.releaseLock();
  }
}
function validateAttendanceDate(value) {
  const date = String(value || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error('Enter a valid attendance date');
  const parsed = new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));
  if (parsed.getFullYear()!==Number(match[1]) || parsed.getMonth()!==Number(match[2])-1 || parsed.getDate()!==Number(match[3])) {
    throw new Error('Enter a valid attendance date');
  }
  return date;
}
function saveAttendance(session, p) {
  if (p.attendance_days === null || p.attendance_days === undefined || String(p.attendance_days).trim() === '') {
    throw new Error('Attendance days are required');
  }
  if (p.total_classes === null || p.total_classes === undefined || String(p.total_classes).trim() === '') {
    throw new Error('Total classes are required');
  }
  const attendanceDays = Number(p.attendance_days);
  const totalClasses = Number(p.total_classes);
  if (!Number.isSafeInteger(attendanceDays) || attendanceDays < 0) throw new Error('Attendance days must be a non-negative whole number');
  if (!Number.isSafeInteger(totalClasses) || totalClasses < 1) throw new Error('Total classes must be a positive whole number');
  if (attendanceDays > totalClasses) throw new Error('Attendance days cannot exceed total classes');
  return saveMonthlyRecord('Attendance','attendance_id',p.attendance_id,session,p.student_id,p.month_year,{
    attendance_days:attendanceDays,
    total_classes:totalClasses
  });
}
function saveFee(session, p) {
  const feeAmount = Number(p.fee_amount);
  const feeStatus = String(p.fee_status || '');
  if (p.fee_amount === null || p.fee_amount === undefined || String(p.fee_amount).trim() === '' || !Number.isFinite(feeAmount) || feeAmount < 0) {
    throw new Error('Fee amount must be a non-negative number');
  }
  if (feeStatus !== 'Paid' && feeStatus !== 'Pending') throw new Error('Select a valid fee status');
  return saveMonthlyRecord('Fees','fee_id',p.fee_id,session,p.student_id,p.month_year,{
    fee_amount:feeAmount,
    fee_status:feeStatus,
    payment_date:p.payment_date || ''
  });
}
function saveMonthlyFeesBatch(session,p) {
  const month = validateMonthYear(p.month_year);
  const entries = validateRosterBatch(session,p.records);
  entries.forEach(entry=>{
    const amount = Number(entry.record.fee_amount);
    if (entry.record.fee_amount===null || entry.record.fee_amount===undefined ||
        String(entry.record.fee_amount).trim()==='' || !Number.isFinite(amount) || amount<0) {
      throw new Error('Enter a valid fee amount for ' + entry.student.name);
    }
    const status = String(entry.record.fee_status || '');
    if (['Paid','Pending','Not paid'].indexOf(status)<0) {
      throw new Error('Select Paid or Not paid for ' + entry.student.name);
    }
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existingByStudent = Object.create(null);
    const submittedIds = Object.create(null);
    entries.forEach(entry=>{submittedIds[entry.student.student_id]=true;});
    readAll('Fees').forEach(record=>{
      if (record.month_year!==month || !submittedIds[record.student_id]) return;
      if (existingByStudent[record.student_id]) throw new Error('Duplicate monthly fee records exist for ' + record.student_id);
      existingByStudent[record.student_id] = record;
    });
    const changes = entries.map(entry=>{
      const existing = existingByStudent[entry.student.student_id];
      const feeStatus = String(entry.record.fee_status)==='Not paid' ? 'Pending' : String(entry.record.fee_status);
      const paymentDate = feeStatus==='Paid'
        ? (existing && existing.payment_date) || Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd')
        : '';
      return {
        id:existing ? existing.fee_id : '',
        values:{
        student_id:entry.student.student_id,
        month_year:month,
        fee_amount:Number(entry.record.fee_amount),
        fee_status:feeStatus,
        payment_date:paymentDate
        }
      };
    });
    return upsertBatchLocked('Fees','fee_id',changes);
  } finally {
    lock.releaseLock();
  }
}
function saveMonthlyRecord(name,idField,id,session,studentId,monthYear,values) {
  const student = getManagedStudent(session,studentId);
  const month = validateMonthYear(monthYear);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const records = readAll(name);
    const recordId = String(id || '');
    const existing = records.find(record=>record[idField]===recordId);
    if (existing && existing.student_id !== student.student_id && session.role !== 'Admin') deny();
    const duplicate = records.find(record=>
      record.student_id === student.student_id &&
      record.month_year === month &&
      record[idField] !== recordId
    );
    if (duplicate) {
      const label = name === 'Fees' ? 'A fee' : 'An attendance';
      throw new Error(`${label} record already exists for this student and month. Edit the existing record instead.`);
    }
    return upsertLocked(name,idField,recordId,{...values,student_id:student.student_id,month_year:month});
  } finally {
    lock.releaseLock();
  }
}
function getManagedStudent(session, studentId) {
  const student = getById('Students','student_id',studentId);
  if (!student) throw new Error('Student not found');
  if (session.role === 'Admin') return student;
  if (session.role !== 'Master') deny();
  requireSelectedProfile(session);
  if (student.master_id !== session.reference_id || student.branch_id !== session.branch_id) deny();
  return student;
}
function masterHasBranch(masterId,branchId) {
  return readAll('Master_Branches').some(link=>link.master_id===String(masterId || '') && link.branch_id===String(branchId || ''));
}
function validateMonthYear(value) {
  const month = String(value || '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Enter the month as YYYY-MM');
  return month;
}
function calculateStudentAge(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) throw new Error('Enter a valid date of birth');
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const birthDate = new Date(year, month - 1, day);
  if (birthDate.getFullYear() !== year || birthDate.getMonth() !== month - 1 || birthDate.getDate() !== day) {
    throw new Error('Enter a valid date of birth');
  }
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (String(value) > today) throw new Error('Date of birth cannot be in the future');
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  return todayYear - year - (todayMonth < month || (todayMonth === month && todayDay < day) ? 1 : 0);
}
function validateAadhaarLastFour(value) {
  const digits = String(value || '');
  if (digits && !/^\d{4}$/.test(digits)) throw new Error('Enter only the last four Aadhaar digits');
}
function validateMobile(value, label) {
  const digits = normalizeMobile(value);
  if (digits.length < 7 || digits.length > 15) throw new Error(label + ' must contain 7 to 15 digits');
}
function ensureUserAccount(role, mobile) {
  const normalized = normalizeMobile(mobile);
  if (!normalized) throw new Error('A mobile number is required to create a login account');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const existing = readAll('Users').filter(item => item.role === role && normalizeMobile(item.username) === normalized);
    if (existing.length > 1) throw new Error('Duplicate login accounts exist for this mobile number and role');
    if (existing.length === 1) return null;
    const temporaryPassword = generateTemporaryPassword();
    const salt = Utilities.getUuid() + Utilities.getUuid();
    const user = upsertLocked('Users', 'user_id', '', {
      username:String(mobile).trim(),
      password_hash:hashPassword(temporaryPassword, salt),
      password_salt:salt,
      role:role,
      reference_id:'',
      must_change_password:'TRUE'
    });
    const profileTable = role === 'Master' ? 'Masters' : 'Students';
    const linkedProfileCount = readAll(profileTable).filter(profile => normalizeMobile(profile.phone) === normalized).length;
    return {username:user.username, temporary_password:temporaryPassword, linked_profile_count:linkedProfileCount};
  } finally {
    lock.releaseLock();
  }
}
function resetPassword(session, p) {
  let role;
  let mobile;
  let student;
  let linkedProfileCount;
  if (session.role === 'Admin') {
    role = String(p.role || '');
    if (role !== 'Master' && role !== 'Student') deny();
    mobile = normalizeMobile(p.mobile);
    const profiles = readAll(role === 'Master' ? 'Masters' : 'Students');
    if (!profiles.some(profile => normalizeMobile(profile.phone) === mobile)) deny();
    linkedProfileCount = profiles.filter(profile => normalizeMobile(profile.phone) === mobile).length;
  } else if (session.role === 'Master') {
    requireSelectedProfile(session);
    if (p.role !== 'Student') deny();
    student = getById('Students', 'student_id', p.student_id);
    if (!student || student.master_id !== session.reference_id || student.branch_id !== session.branch_id) deny();
    role = 'Student';
    mobile = normalizeMobile(student.phone);
    linkedProfileCount = readAll('Students').filter(profile => normalizeMobile(profile.phone) === mobile).length;
  } else {
    deny();
  }
  if (!mobile) throw new Error('A valid mobile number is required');
  const matchingUsers = readAll('Users').filter(item => item.role === role && normalizeMobile(item.username) === mobile);
  if (!matchingUsers.length) throw new Error('No login account is linked to this mobile number');
  if (matchingUsers.length > 1) throw new Error('Multiple login accounts use this mobile number; ask an Admin to remove duplicates');
  const user = matchingUsers[0];
  let resetRequest;
  if (p.request_id) {
    resetRequest = getById('Password_Requests', 'request_id', p.request_id);
    if (!resetRequest || resetRequest.student_id !== (student && student.student_id) || resetRequest.master_id !== session.reference_id || resetRequest.status !== 'Pending') deny();
  }

  const temporaryPassword = generateTemporaryPassword();
  const salt = Utilities.getUuid() + Utilities.getUuid();
  upsert('Users', 'user_id', user.user_id, {
    password_hash:hashPassword(temporaryPassword, salt),
    password_salt:salt,
    must_change_password:'TRUE'
  });
  if (resetRequest) upsert('Password_Requests', 'request_id', resetRequest.request_id, {status:'Resolved'});
  return {username:user.username, temporary_password:temporaryPassword, linked_profile_count:linkedProfileCount};
}
function requestStudentPasswordReset(mobile) {
  const normalized = normalizeMobile(mobile);
  if (normalized.length < 7 || normalized.length > 15) {
    return json(true, {message:'If the number matches a student account, the assigned Master has received a reset request.'});
  }
  const cache = CacheService.getScriptCache();
  const throttleKey = 'password-reset-request:' + normalized;
  if (!cache.get(throttleKey)) {
    const hasAccount = readAll('Users').some(user => user.role === 'Student' && normalizeMobile(user.username) === normalized);
    if (hasAccount) {
      const students = readAll('Students').filter(student => normalizeMobile(student.phone) === normalized && student.student_id);
      const requests = readAll('Password_Requests');
      students.forEach(student => {
        const alreadyPending = requests.some(request => request.student_id === student.student_id && request.status === 'Pending');
        if (!alreadyPending) {
          upsert('Password_Requests', 'request_id', '', {
            student_id:student.student_id, mobile:normalized, master_id:student.master_id,
            created_at:new Date(), status:'Pending'
          });
        }
      });
      cache.put(throttleKey, '1', 900);
    }
  }
  return json(true, {message:'If the number matches a student account, the assigned Master has received a reset request.'});
}
function getPendingPasswordRequests(masterId,branchId) {
  const students = readAll('Students');
  return readAll('Password_Requests')
    .filter(request => request.master_id === masterId && request.status === 'Pending')
    .map(request => {
      const student = students.find(item => item.student_id === request.student_id);
      return student && student.branch_id===branchId
        ? {...request, student_name:student.name}
        : null;
    })
    .filter(Boolean);
}
function profileForPhoto(session, entity, profileId, upload) {
  const id = String(profileId || '');
  let profile;
  if (entity === 'student') profile = getById('Students', 'student_id', id);
  else if (entity === 'master') profile = getById('Masters', 'master_id', id);
  else throw new Error('Unknown profile type');
  if (!profile) throw new Error('Profile not found');

  if (session.role === 'Admin') return profile;
  if (upload) {
    if (session.role !== 'Master' || entity !== 'student') deny();
    requireSelectedProfile(session);
    if (profile.master_id !== session.reference_id || profile.branch_id !== session.branch_id) deny();
    return profile;
  }
  if (session.role === 'Master' && entity === 'student') {
    requireSelectedProfile(session);
    if (profile.master_id !== session.reference_id || profile.branch_id !== session.branch_id) deny();
    return profile;
  }
  if (session.role === 'Master' && entity === 'master' && id === session.reference_id) return profile;
  if (session.role === 'Student' && entity === 'student' && id === session.reference_id) return profile;
  deny();
}
function getProfilePhoto(session, p) {
  const profile = profileForPhoto(session, p.entity, p.profile_id, false);
  if (!profile.photo_file_id) throw new Error('No profile photo uploaded');
  const blob = DriveApp.getFileById(profile.photo_file_id).getBlob();
  return json(true, {mime_type:blob.getContentType(), data:Utilities.base64Encode(blob.getBytes())});
}
function uploadProfilePhoto(session, p) {
  const profile = profileForPhoto(session, p.entity, p.profile_id, true);
  const mimeType = String(p.mime_type || '');
  if (!['image/jpeg','image/png','image/webp'].includes(mimeType)) throw new Error('Upload a JPG, PNG, or WebP image');
  const encoded = String(p.data || '');
  if (!encoded) throw new Error('Photo data is missing');
  const bytes = Utilities.base64Decode(encoded);
  const fileName = String(p.file_name || 'profile-photo').replace(/[^\w.-]/g, '_').slice(0, 100);
  const file = getProfilePhotoFolder().createFile(Utilities.newBlob(bytes, mimeType, fileName));
  try {
    const name = p.entity === 'master' ? 'Masters' : 'Students';
    const idField = p.entity === 'master' ? 'master_id' : 'student_id';
    upsert(name, idField, p.profile_id, {photo_file_id:file.getId()});
  } catch (err) {
    file.setTrashed(true);
    throw err;
  }
  if (profile.photo_file_id && profile.photo_file_id !== file.getId()) {
    DriveApp.getFileById(profile.photo_file_id).setTrashed(true);
  }
  return json(true, {photo_file_id:file.getId()});
}
function getProfilePhotoFolder() {
  return DriveApp.getFolderById(getRequiredScriptProperty('VKM_PROFILE_PHOTO_FOLDER_ID'));
}
function authorizeProfilePhotoStorage() { return getProfilePhotoFolder().getId(); }
function createInitialAdmin() {
  initializeSheet();
  if (readAll('Users').length) throw new Error('Users already exist; use an Admin password reset instead');
  const ui = SpreadsheetApp.getUi();
  const usernameResponse = ui.prompt('Create initial Admin', 'Enter the Admin login username', ui.ButtonSet.OK_CANCEL);
  if (usernameResponse.getSelectedButton() !== ui.Button.OK) return;
  const username = usernameResponse.getResponseText().trim();
  const passwordResponse = ui.prompt('Create initial Admin', 'Enter the Admin password (at least 8 characters)', ui.ButtonSet.OK_CANCEL);
  if (passwordResponse.getSelectedButton() !== ui.Button.OK) return;
  const password = passwordResponse.getResponseText();
  if (!username || password.length < 8) throw new Error('Enter a username and a password of at least 8 characters');
  const salt = Utilities.getUuid() + Utilities.getUuid();
  upsert('Users', 'user_id', '', {
    username:username, password_hash:hashPassword(password, salt), password_salt:salt,
    role:'Admin', reference_id:'', must_change_password:'FALSE'
  });
  ui.alert('Admin account created.');
}

function adminDashboard() {
  const branches = readAll('Branches');
  const masters = mastersWithBranches();
  const students = readAll('Students');
  const fees = readAll('Fees');
  return json(true, {
    data:{
      branches:branches.length,
      masters:masters.length,
      students:students.length,
      pendingFees:fees.filter(item => item.fee_status === 'Pending').length
    },
    branches,
    masters,
    students
  });
}

function initializeSheet() {
  const ss=SpreadsheetApp.openById(getRequiredScriptProperty('VKM_SHEET_ID'));
  Object.keys(SCHEMAS).forEach(name=>{
    let sh=ss.getSheetByName(name); if(!sh) sh=ss.insertSheet(name);
    if (name === 'Users') migrateLegacyUsers(sh);
    const range=sh.getRange(1,1,1,SCHEMAS[name].length);
    range.setValues([SCHEMAS[name]]);
  });
  migrateLegacyAttendanceFees(ss);
  migrateMasterBranches();
  migrateDuplicateMonthlyFees(ss);
  migrateLegacyBeltGradings(ss);
  migrateLegacyTournamentBrochures(ss);
  PropertiesService.getScriptProperties().setProperty('VKM_SHEET_SCHEMA_VERSION', SHEET_SCHEMA_VERSION);
}
function migrateLegacyBeltGradings(ss) {
  const oldRecords = readAll('Belt_Gradings');
  if (!oldRecords.length) return;
  const existingSessions = readAll('Grading_Sessions');
  const existingRegistrations = readAll('Belt_Grading_Registrations');
  const sessionIdByDate = Object.create(null);
  const existingRegistrationIds = Object.create(null);
  existingSessions.forEach(record=>{
    if (!sessionIdByDate[record.grading_date]) sessionIdByDate[record.grading_date]=record.session_id;
  });
  existingRegistrations.forEach(record=>{existingRegistrationIds[record.registration_id]=true;});
  const newSessions = [];
  const newRegistrations = [];
  oldRecords.forEach(record=>{
    if (!record.grading_id) throw new Error('A legacy belt grading record is missing its ID');
    const gradingDate = validateAttendanceDate(record.grading_date);
    let sessionId = sessionIdByDate[gradingDate];
    if (!sessionId) {
      sessionId = 'LEGACY-GRADING-' + gradingDate.replace(/-/g,'');
      sessionIdByDate[gradingDate]=sessionId;
      newSessions.push({session_id:sessionId,grading_date:gradingDate,location:'Location not recorded'});
    }
    const registrationId = 'LEGACY-' + record.grading_id;
    if (existingRegistrationIds[registrationId]) return;
    existingRegistrationIds[registrationId]=true;
    newRegistrations.push({
      registration_id:registrationId,
      session_id:sessionId,
      student_id:record.student_id,
      previous_belt:record.previous_belt,
      target_belt:record.target_belt,
      awarded_belt:record.awarded_belt,
      result:record.result,
      grading_fee:record.grading_fee,
      fee_status:record.fee_status
    });
  });
  [
    ['Grading_Sessions',newSessions],
    ['Belt_Grading_Registrations',newRegistrations]
  ].forEach(([name,records])=>{
    if (!records.length) return;
    const target = ss.getSheetByName(name);
    const rows = records.map(record=>SCHEMAS[name].map(header=>record[header] === undefined ? '' : record[header]));
    target.getRange(target.getLastRow()+1,1,rows.length,SCHEMAS[name].length).setValues(rows);
  });
}
function migrateLegacyTournamentBrochures(ss) {
  const tournaments=readAll('Tournaments');
  const branches=readAll('Branches');
  const existingPairs=Object.create(null);
  readAll('Tournament_Brochures').forEach(record=>{
    existingPairs[record.branch_id+'|'+record.tournament_id]=true;
  });
  const rows=[];
  tournaments.forEach(tournament=>branches.forEach(branch=>{
    const pair=branch.branch_id+'|'+tournament.tournament_id;
    if (existingPairs[pair]) return;
    const legacyFee=String(tournament.tournament_fee || '').trim();
    const categoryFee=field=>String(tournament[field] || '').trim() || legacyFee;
    const fees={
      kata_fee:categoryFee('kata_fee'),
      kumite_fee:categoryFee('kumite_fee'),
      team_kata_fee:categoryFee('team_kata_fee'),
      team_kumite_fee:categoryFee('team_kumite_fee')
    };
    if (!Object.keys(fees).some(field=>fees[field]!=='')) return;
    rows.push([
      'LEGACY-TB-'+Utilities.getUuid(),
      branch.branch_id,
      tournament.tournament_id,
      fees.kata_fee,
      fees.kumite_fee,
      fees.team_kata_fee,
      tournament.team_kata_participants || '',
      fees.team_kumite_fee,
      tournament.team_kumite_participants || ''
    ]);
    existingPairs[pair]=true;
  }));
  if (!rows.length) return;
  const target=ss.getSheetByName('Tournament_Brochures');
  target.getRange(target.getLastRow()+1,1,rows.length,SCHEMAS.Tournament_Brochures.length).setValues(rows);
}
function migrateMasterBranches() {
  const originalMasters = readAll('Masters');
  preserveMasterIdSequence(originalMasters);
  const existingLinks = readAll('Master_Branches');
  const students = readAll('Students');
  const groupsByKey = Object.create(null);
  const canonicalByOldId = Object.create(null);
  const canonicalByPhone = Object.create(null);
  originalMasters.forEach(master=>{
    const phone = normalizeMobile(master.phone);
    const groupKey = phone ? 'phone:' + phone : 'id:' + master.master_id;
    if (!groupsByKey[groupKey]) groupsByKey[groupKey] = [];
    groupsByKey[groupKey].push(master);
  });

  const mergedMasters = [];
  const linksByMaster = Object.create(null);
  Object.keys(groupsByKey).forEach(groupKey=>{
    const group = groupsByKey[groupKey];
    const canonical = {...group[0]};
    group.forEach(master=>{
      if (master.master_id) canonicalByOldId[master.master_id] = canonical.master_id;
      SCHEMAS.Masters.forEach(field=>{
        if ((!canonical[field] || canonical[field] === '') && master[field]) canonical[field] = master[field];
      });
    });
    const branchIds = [];
    group.forEach(master=>{ if (master.branch_id) branchIds.push(master.branch_id); });
    existingLinks.forEach(link=>{
      if (group.some(master=>master.master_id===link.master_id) && link.branch_id) branchIds.push(link.branch_id);
    });
    students.forEach(student=>{
      if (group.some(master=>master.master_id===student.master_id) && student.branch_id) branchIds.push(student.branch_id);
    });
    const uniqueBranchIds = uniqueValues(branchIds);
    if (uniqueBranchIds.length) canonical.branch_id = uniqueBranchIds[0];
    mergedMasters.push(canonical);
    linksByMaster[canonical.master_id] = uniqueBranchIds.map(branchId=>({master_id:canonical.master_id,branch_id:branchId}));
    const phone = normalizeMobile(canonical.phone);
    if (phone) canonicalByPhone[phone] = canonical.master_id;
  });

  const mergedLinks = [];
  Object.keys(linksByMaster).forEach(masterId=>mergedLinks.push(...linksByMaster[masterId]));
  writeSheetRecords('Master_Branches',mergedLinks);
  rewriteMasterReferenceColumn('Students','master_id',current=>canonicalByOldId[current] || current);
  rewriteMasterReferenceColumn('Password_Requests','master_id',current=>canonicalByOldId[current] || current);
  rewriteMasterReferenceColumn('Users','reference_id',(current,row,headers)=>{
    if (String(row[headers.indexOf('role')] || '')!=='Master') return current;
    return canonicalByPhone[normalizeMobile(row[headers.indexOf('username')])] ||
      canonicalByOldId[current] || current;
  });
  writeSheetRecords('Masters',mergedMasters);
}
function migrateDuplicateMonthlyFees(ss) {
  const sh = ss.getSheetByName('Fees');
  if (!sh || sh.getLastRow()<3) return;
  const lastRow = sh.getLastRow();
  const lastColumn = sh.getLastColumn();
  const values = sh.getRange(1,1,lastRow,lastColumn).getValues();
  const headers = values[0].map(String);
  const studentIndex = headers.indexOf('student_id');
  const monthIndex = headers.indexOf('month_year');
  if (studentIndex<0 || monthIndex<0) throw new Error('Fees sheet is missing student_id or month_year');
  const groups = Object.create(null);
  const uniqueRows = [];
  let duplicateFound = false;
  values.slice(1).forEach((row,index)=>{
    if (!row.some(value=>value!=='' && value!==null)) return;
    const studentId = String(row[studentIndex] || '').trim();
    const month = normalizeLegacyMonthYear(row[monthIndex]);
    if (!studentId || !month) {
      uniqueRows.push({position:index,row:row});
      return;
    }
    const key = studentId + '|' + month;
    const previous = groups[key];
    if (!previous) {
      groups[key] = {position:index,row:row};
      return;
    }
    duplicateFound = true;
    const latestRow = row.slice();
    latestRow.forEach((value,column)=>{
      if ((value==='' || value===null) && previous.row[column]!=='' && previous.row[column]!==null) {
        latestRow[column] = previous.row[column];
      }
    });
    groups[key] = {position:index,row:latestRow};
  });
  if (!duplicateFound) return;
  const retainedRows = uniqueRows.concat(Object.keys(groups).map(key=>groups[key]))
    .sort((left,right)=>left.position-right.position)
    .map(entry=>entry.row);
  sh.getRange(2,1,lastRow-1,lastColumn).clearContent();
  if (retainedRows.length) sh.getRange(2,1,retainedRows.length,lastColumn).setValues(retainedRows);
}
function rewriteMasterReferenceColumn(name,field,resolve) {
  const sh = sheet(name);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return;
  const headers = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const columnIndex = headers.indexOf(field);
  if (columnIndex < 0) throw new Error(name + ' sheet is missing the ' + field + ' column');
  const rows = sh.getRange(2,1,lastRow-1,headers.length).getValues();
  const updated = rows.map(row=>[resolve(String(row[columnIndex] || ''),row,headers)]);
  sh.getRange(2,columnIndex+1,updated.length,1).setValues(updated);
}
function preserveMasterIdSequence(masters) {
  const config = SEQUENTIAL_ID_CONFIG.Masters;
  const key = 'VKM_NEXT_ID_' + config.prefix;
  const properties = PropertiesService.getScriptProperties();
  const storedValue = properties.getProperty(key);
  const storedSequence = storedValue === null ? 0 : Number(storedValue);
  if (!Number.isSafeInteger(storedSequence) || storedSequence < 0) throw new Error('Invalid Master ID counter');
  const pattern = new RegExp('^' + config.prefix + '(\\d+)$');
  const highestExisting = masters.reduce((highest,master)=>{
    const match = pattern.exec(String(master[config.field] || ''));
    if (!match) return highest;
    const sequence = Number(match[1]);
    if (!Number.isSafeInteger(sequence)) throw new Error('Invalid existing Master ID');
    return Math.max(highest,sequence);
  },0);
  if (highestExisting > storedSequence) properties.setProperty(key,String(highestExisting));
}
function migrateLegacyAttendanceFees(ss) {
  const legacySheet = ss.getSheetByName('Attendance_Fees');
  if (!legacySheet || legacySheet.getLastRow() < 2) return;
  const lastRow = legacySheet.getLastRow();
  const lastColumn = legacySheet.getLastColumn();
  const values = legacySheet.getRange(1,1,lastRow,lastColumn).getValues();
  const headers = values[0].map(value=>String(value));
  const requiredHeaders = ['record_id','student_id','month_year','attendance_days','total_classes','fee_amount','fee_status','payment_date'];
  requiredHeaders.forEach(header=>{
    if (headers.indexOf(header) < 0) throw new Error('Legacy Attendance_Fees sheet is missing the ' + header + ' column');
  });
  const column = header=>headers.indexOf(header);
  const existingAttendanceIds = Object.create(null);
  readAll('Attendance').forEach(record=>{existingAttendanceIds[record.attendance_id]=true;});
  const existingFeeIds = Object.create(null);
  readAll('Fees').forEach(record=>{existingFeeIds[record.fee_id]=true;});
  const attendanceRows = [];
  const feeRows = [];
  const legacyIdCounts = Object.create(null);
  values.slice(1).forEach((row,index)=>{
    if (!row.some(value=>value!==''&&value!==null)) return;
    const rowNumber = index + 2;
    const value = header=>row[column(header)];
    const text = (header,format) => {
      const cell = value(header);
      if (cell instanceof Date) return Utilities.formatDate(cell,Session.getScriptTimeZone(),format);
      return String(cell === null || cell === undefined ? '' : cell).trim();
    };
    const studentId = text('student_id','yyyy-MM-dd');
    const monthYear = normalizeLegacyMonthYear(value('month_year'));
    const attendanceDays = value('attendance_days');
    const totalClasses = value('total_classes');
    const feeAmount = value('fee_amount');
    const feeStatus = text('fee_status','yyyy-MM-dd');
    const paymentDate = text('payment_date','yyyy-MM-dd');
    const hasAttendance = attendanceDays !== '' && attendanceDays !== null && attendanceDays !== undefined ||
      totalClasses !== '' && totalClasses !== null && totalClasses !== undefined;
    const hasFee = feeAmount !== '' && feeAmount !== null && feeAmount !== undefined ||
      feeStatus !== '' || paymentDate !== '';
    if (!hasAttendance && !hasFee) return;
    if (!studentId) throw new Error('Legacy Attendance_Fees row ' + rowNumber + ' is missing student_id');
    if (!monthYear) throw new Error('Legacy Attendance_Fees row ' + rowNumber + ' is missing month_year');
    const legacyId = text('record_id','yyyy-MM-dd') || 'ROW' + rowNumber;
    legacyIdCounts[legacyId] = (legacyIdCounts[legacyId] || 0) + 1;
    const recordKey = legacyId + (legacyIdCounts[legacyId] > 1 ? '-' + legacyIdCounts[legacyId] : '');
    if (hasAttendance) {
      const attendanceId = 'LEGACY-ATT-' + recordKey;
      if (!existingAttendanceIds[attendanceId]) {
        attendanceRows.push([attendanceId,studentId,monthYear,attendanceDays,totalClasses]);
        existingAttendanceIds[attendanceId] = true;
      }
    }
    if (hasFee) {
      const feeId = 'LEGACY-FEE-' + recordKey;
      if (!existingFeeIds[feeId]) {
        feeRows.push([feeId,studentId,monthYear,feeAmount,feeStatus,paymentDate]);
        existingFeeIds[feeId] = true;
      }
    }
  });
  if (attendanceRows.length) {
    const target = ss.getSheetByName('Attendance');
    target.getRange(target.getLastRow()+1,1,attendanceRows.length,SCHEMAS.Attendance.length).setValues(attendanceRows);
  }
  if (feeRows.length) {
    const target = ss.getSheetByName('Fees');
    target.getRange(target.getLastRow()+1,1,feeRows.length,SCHEMAS.Fees.length).setValues(feeRows);
  }
}
function normalizeLegacyMonthYear(value) {
  if (value instanceof Date) return Utilities.formatDate(value,Session.getScriptTimeZone(),'yyyy-MM');
  const month = String(value === null || value === undefined ? '' : value).trim();
  let match = /^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/.exec(month);
  if (match && Number(match[2]) >= 1 && Number(match[2]) <= 12) {
    return match[1] + '-' + ('0' + match[2]).slice(-2);
  }
  match = /^(\d{1,2})[-/](\d{4})$/.exec(month);
  if (match && Number(match[1]) >= 1 && Number(match[1]) <= 12) {
    return match[2] + '-' + ('0' + match[1]).slice(-2);
  }
  match = /^([A-Za-z]+)[\s/-]+(\d{4})$/.exec(month);
  if (match) {
    const names = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    const monthIndex = names.indexOf(match[1].slice(0,3).toLowerCase());
    if (monthIndex >= 0) return match[2] + '-' + ('0' + (monthIndex+1)).slice(-2);
  }
  return month;
}
function ensureSheetInitialized() {
  const properties = PropertiesService.getScriptProperties();
  const spreadsheetId = getRequiredScriptProperty('VKM_SHEET_ID');
  if (properties.getProperty('VKM_SHEET_SCHEMA_VERSION') === SHEET_SCHEMA_VERSION) {
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    if (hasAllRequiredSheets(spreadsheet)) return;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (properties.getProperty('VKM_SHEET_SCHEMA_VERSION') !== SHEET_SCHEMA_VERSION) {
      initializeSheet();
      return;
    }
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    if (!hasAllRequiredSheets(spreadsheet)) initializeMissingSchemaSheets(spreadsheet);
  } finally {
    lock.releaseLock();
  }
}
function hasAllRequiredSheets(spreadsheet) {
  return Object.keys(SCHEMAS).every(name => spreadsheet.getSheetByName(name) !== null);
}
function initializeMissingSchemaSheets(spreadsheet) {
  Object.keys(SCHEMAS).forEach(name => {
    if (spreadsheet.getSheetByName(name)) return;
    const sh = spreadsheet.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMAS[name].length).setValues([SCHEMAS[name]]);
  });
}
function migrateLegacyUsers(sh) {
  const lastRow = sh.getLastRow();
  const lastColumn = sh.getLastColumn();
  if (!lastRow || !lastColumn) return;
  const values = sh.getRange(1, 1, lastRow, lastColumn).getValues();
  const oldHeaders = values[0].map(value => String(value));
  if (oldHeaders.indexOf('password_hash') >= 0) return;
  const passwordIndex = oldHeaders.indexOf('password');
  if (passwordIndex < 0) return;

  const index = key => oldHeaders.indexOf(key);
  const migrated = [SCHEMAS.Users];
  const seenAccounts = {};
  values.slice(1).forEach((row, offset) => {
    if (!row.some(value => value !== '' && value !== null)) return;
    const value = key => index(key) >= 0 ? String(row[index(key)] || '') : '';
    const username = value('username');
    if (!username) throw new Error(`Users row ${offset + 2} is missing a username; remove or complete it before migrating accounts`);
    const role = value('role');
    if (['Admin','Master','Student'].indexOf(role) < 0) throw new Error(`Users row ${offset + 2} has an unsupported role`);
    const password = value('password');
    if (role === 'Admin' && !password) throw new Error(`Users row ${offset + 2} is missing a password; add one before migrating accounts`);
    const accountKey = role + ':' + (role === 'Admin' ? username : normalizeMobile(username));
    if (seenAccounts[accountKey]) return;
    seenAccounts[accountKey] = true;
    const salt = Utilities.getUuid() + Utilities.getUuid();
    const migratedPassword = role === 'Admin' ? password : generateTemporaryPassword();
    migrated.push([
      value('user_id'), username, hashPassword(migratedPassword, salt), salt, role,
      value('reference_id'), role === 'Admin' ? 'FALSE' : 'TRUE'
    ]);
  });
  sh.getRange(1, 1, migrated.length, SCHEMAS.Users.length).setValues(migrated);
  if (lastRow >= migrated.length + 1) {
    sh.getRange(migrated.length + 1, 1, lastRow - migrated.length, Math.max(lastColumn, SCHEMAS.Users.length)).clearContent();
  }
  if (lastColumn > SCHEMAS.Users.length) {
    sh.getRange(1, SCHEMAS.Users.length + 1, Math.max(lastRow, 1), lastColumn - SCHEMAS.Users.length).clearContent();
  }
}
function sheet(name) {
  const result = SpreadsheetApp.openById(getRequiredScriptProperty('VKM_SHEET_ID')).getSheetByName(name);
  if (!result) throw new Error('Required sheet tab "' + name + '" is missing');
  return result;
}
function getRequiredScriptProperty(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error('Configure ' + name + ' in Apps Script Script Properties');
  return value;
}
function readAll(name) {
  const sh=sheet(name), last=sh.getLastRow(); if(last<2)return[];
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];
  return sh.getRange(2,1,last-1,headers.length).getValues().filter(r=>r.some(v=>v!=='')).map(r=>{
    const o={};
    headers.forEach((h,i)=>o[h]=r[i] instanceof Date ? Utilities.formatDate(r[i],Session.getScriptTimeZone(),'yyyy-MM-dd') : String(r[i]??''));
    if ((name==='Fees' || name==='Attendance') && headers.indexOf('month_year')>=0) {
      o.month_year = normalizeLegacyMonthYear(r[headers.indexOf('month_year')]);
    }
    if (name === 'Students' && o.date_of_birth) o.age = String(calculateStudentAge(o.date_of_birth));
    return o;
  });
}
function writeSheetRecords(name,records) {
  const sh = sheet(name);
  const headers = SCHEMAS[name];
  const lastRow = sh.getLastRow();
  if (lastRow > 1) sh.getRange(2,1,lastRow-1,headers.length).clearContent();
  if (!records.length) return;
  const rows = records.map(record=>headers.map(header=>record[header] === undefined || record[header] === null ? '' : record[header]));
  sh.getRange(2,1,rows.length,headers.length).setValues(rows);
}
function getById(name,idField,id) { return readAll(name).find(r=>r[idField]===String(id)); }
function upsert(name,idField,id,values) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return upsertLocked(name,idField,id,values);
  } finally {
    lock.releaseLock();
  }
}
function upsertLocked(name,idField,id,values) {
  const sh=sheet(name), all=readAll(name), headers=SCHEMAS[name];
  let rowIndex=all.findIndex(r=>r[idField]===String(id));
  const existing = rowIndex < 0 ? null : all[rowIndex];
  if(rowIndex<0){id=nextRecordId(name,idField,all); rowIndex=all.length+2;} else {rowIndex=rowIndex+2;}
  const rowValues=headers.map(h=>h===idField?id:(Object.prototype.hasOwnProperty.call(values, h) ? (values[h] ?? '') : (existing ? existing[h] : '')));
  sh.getRange(rowIndex,1,1,headers.length).setValues([rowValues]);
  const result={};headers.forEach((h,i)=>result[h]=rowValues[i]);return result;
}
function upsertBatchLocked(name,idField,entries) {
  const sh = sheet(name);
  const all = readAll(name);
  const headers = SCHEMAS[name];
  const rowById = Object.create(null);
  all.forEach((record,index)=>{rowById[record[idField]]={record:record,row:index+2};});
  const updates = [];
  const appendedRows = [];
  const results = [];
  const newRecords = [];
  entries.forEach(entry=>{
    let id = String(entry.id || '');
    const location = id ? rowById[id] : null;
    const existing = location ? location.record : null;
    if (!existing) id = nextRecordId(name,idField,all.concat(newRecords));
    const rowValues = headers.map(header=>
      header===idField ? id :
        Object.prototype.hasOwnProperty.call(entry.values,header) ? (entry.values[header] ?? '') :
          (existing ? existing[header] : '')
    );
    const result = {};
    headers.forEach((header,index)=>{result[header]=rowValues[index];});
    results.push(result);
    if (location) {
      updates.push({row:location.row,values:rowValues});
    } else {
      appendedRows.push(rowValues);
      newRecords.push(result);
    }
  });
  updates.sort((left,right)=>left.row-right.row);
  for (let index=0;index<updates.length;) {
    let end=index+1;
    while (end<updates.length && updates[end].row===updates[end-1].row+1) end++;
    const batch=updates.slice(index,end);
    sh.getRange(batch[0].row,1,batch.length,headers.length).setValues(batch.map(item=>item.values));
    index=end;
  }
  if (appendedRows.length) {
    sh.getRange(sh.getLastRow()+1,1,appendedRows.length,headers.length).setValues(appendedRows);
  }
  return results;
}
function nextRecordId(name,idField,records) {
  const config = SEQUENTIAL_ID_CONFIG[name];
  if (!config || config.field !== idField) return Utilities.getUuid();

  const properties = PropertiesService.getScriptProperties();
  const counterKey = 'VKM_NEXT_ID_' + config.prefix;
  const storedValue = properties.getProperty(counterKey);
  const storedSequence = storedValue === null ? 0 : Number(storedValue);
  if (!Number.isSafeInteger(storedSequence) || storedSequence < 0) {
    throw new Error('Invalid ID counter for ' + name);
  }

  const idPattern = new RegExp('^' + config.prefix + '(\\d+)$');
  const highestExisting = records.reduce((highest, record) => {
    const match = idPattern.exec(String(record[idField] || ''));
    if (!match) return highest;
    const sequence = Number(match[1]);
    if (!Number.isSafeInteger(sequence)) throw new Error('Invalid existing ID for ' + name);
    return Math.max(highest, sequence);
  }, 0);
  const nextSequence = Math.max(storedSequence, highestExisting) + 1;
  if (!Number.isSafeInteger(nextSequence)) throw new Error('ID sequence exhausted for ' + name);
  properties.setProperty(counterKey, String(nextSequence));
  return config.prefix + String(nextSequence).padStart(4, '0');
}
function deleteById(name,idField,id) {
  const sh=sheet(name), all=readAll(name), headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];
  const rowIndex=all.findIndex(r=>r[idField]===String(id)); if(rowIndex<0)throw new Error('Record not found'); sh.deleteRow(rowIndex+2);
}
function json(success,data,error) {
  const output={success:!!success}; if(data!==undefined&&data!==null)Object.assign(output,data); if(error)output.error=error;
  return ContentService.createTextOutput(JSON.stringify(output)).setMimeType(ContentService.MimeType.JSON);
}
