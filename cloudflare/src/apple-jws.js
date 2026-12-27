// Pure WebCrypto StoreKit 2 JWS + X.509 x5c certificate chain verifier.
// Zero external dependencies; runs identically on Cloudflare Workers and Node 20+.

export const APPLE_ROOT_CA_G3_SHA256 =
  '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179'

const SIG_OID_TO_HASH = {
  '1.2.840.10045.4.3.2': 'SHA-256',
  '1.2.840.10045.4.3.3': 'SHA-384',
}

const CURVE_OID_TO_NAME = {
  '1.2.840.10045.3.1.7': 'P-256',
  '1.3.132.0.34': 'P-384',
}

const CURVE_TO_COORD_LEN = {
  'P-256': 32,
  'P-384': 48,
}

export class JwsVerificationError extends Error {
  constructor(message, status = 401) {
    super(message)
    this.name = 'JwsVerificationError'
    this.status = status
  }
}

export function base64ToBytes(b64) {
  const binary = atob(b64.replace(/\s+/g, ''))
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export function base64UrlToBytes(b64url) {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  return base64ToBytes(normalized + '='.repeat(padLen))
}

export function bytesToHex(bytes) {
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

export async function sha256Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return bytesToHex(new Uint8Array(digest))
}

function decodeUtf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes)
}

function parseAsn1(bytes, offset = 0, limit = bytes.length) {
  if (offset >= limit) throw new Error('Unexpected end of ASN.1 data')
  const tag = bytes[offset]
  let pos = offset + 1
  if (pos >= limit) throw new Error('Truncated ASN.1 length')

  const lenByte = bytes[pos++]
  let length = 0
  if ((lenByte & 0x80) === 0) {
    length = lenByte
  } else {
    const numOctets = lenByte & 0x7f
    if (numOctets === 0 || numOctets > 4) {
      throw new Error('Unsupported ASN.1 length encoding')
    }
    if (pos + numOctets > limit) throw new Error('Truncated ASN.1 long length')
    for (let i = 0; i < numOctets; i++) {
      length = (length << 8) | bytes[pos++]
    }
  }

  const end = pos + length
  if (end > limit) throw new Error('ASN.1 element exceeds parent bounds')

  return {
    tag,
    start: offset,
    valueStart: pos,
    end,
    bytes: bytes.subarray(offset, end),
    value: bytes.subarray(pos, end),
  }
}

function parseChildren(node) {
  const children = []
  let pos = node.valueStart
  while (pos < node.end) {
    const child = parseAsn1(node.bytes, pos - node.start, node.end - node.start)
    const absolute = {
      tag: child.tag,
      start: child.start + node.start,
      valueStart: child.valueStart + node.start,
      end: child.end + node.start,
      bytes: node.bytes.subarray(child.start, child.end),
      value: node.bytes.subarray(child.valueStart, child.end),
    }
    children.push(absolute)
    pos = absolute.end
  }
  return children
}

function decodeOid(value) {
  if (value.length === 0) throw new Error('Empty OID')
  const parts = [Math.floor(value[0] / 40), value[0] % 40]
  let acc = 0
  let inSubid = false
  for (let i = 1; i < value.length; i++) {
    const b = value[i]
    acc = (acc << 7) | (b & 0x7f)
    inSubid = true
    if ((b & 0x80) === 0) {
      parts.push(acc)
      acc = 0
      inSubid = false
    }
  }
  if (inSubid) throw new Error('Truncated OID subidentifier')
  return parts.join('.')
}

function parseAsn1Time(node) {
  const text = new TextDecoder('ascii').decode(node.value)
  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMMSSZ
    const match = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
    if (!match) throw new Error(`Invalid UTCTime: ${text}`)
    const yy = Number(match[1])
    const year = yy >= 50 ? 1900 + yy : 2000 + yy
    return new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6])))
  }
  if (node.tag === 0x18) {
    // GeneralizedTime: YYYYMMDDHHMMSSZ
    const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
    if (!match) throw new Error(`Invalid GeneralizedTime: ${text}`)
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6])))
  }
  throw new Error(`Unexpected ASN.1 time tag: 0x${node.tag.toString(16)}`)
}

export function parseX509(derBytes) {
  const cert = parseAsn1(derBytes)
  if (cert.tag !== 0x30) throw new Error('Certificate is not an ASN.1 SEQUENCE')

  const certParts = parseChildren(cert)
  if (certParts.length < 3) throw new Error('Malformed X.509 certificate structure')

  const tbs = certParts[0]
  const sigAlg = certParts[1]
  const sigBitString = certParts[2]

  if (tbs.tag !== 0x30) throw new Error('Malformed TBSCertificate')
  if (sigAlg.tag !== 0x30) throw new Error('Malformed signatureAlgorithm')
  if (sigBitString.tag !== 0x03 || sigBitString.value.length < 2) {
    throw new Error('Malformed signatureValue BIT STRING')
  }

  const sigAlgParts = parseChildren(sigAlg)
  if (sigAlgParts.length < 1 || sigAlgParts[0].tag !== 0x06) {
    throw new Error('Missing signatureAlgorithm OID')
  }
  const sigOid = decodeOid(sigAlgParts[0].value)
  const sigHash = SIG_OID_TO_HASH[sigOid]
  if (!sigHash) throw new Error(`Unsupported certificate signature OID: ${sigOid}`)

  // Strip unused-bits prefix byte from BIT STRING
  const sigDer = sigBitString.value.subarray(1)

  const tbsParts = parseChildren(tbs)
  let idx = 0
  // Optional version [0] EXPLICIT
  if (tbsParts[idx] && tbsParts[idx].tag === 0xa0) idx++
  // serialNumber, signature, issuer, validity, subject, subjectPublicKeyInfo
  const validity = tbsParts[idx + 3]
  const spki = tbsParts[idx + 5]
  if (!validity || validity.tag !== 0x30) throw new Error('Missing certificate validity')
  if (!spki || spki.tag !== 0x30) throw new Error('Missing SubjectPublicKeyInfo')

  const validityParts = parseChildren(validity)
  if (validityParts.length < 2) throw new Error('Incomplete certificate validity')
  const notBefore = parseAsn1Time(validityParts[0])
  const notAfter = parseAsn1Time(validityParts[1])

  const spkiParts = parseChildren(spki)
  if (spkiParts.length < 2 || spkiParts[0].tag !== 0x30) {
    throw new Error('Malformed SubjectPublicKeyInfo')
  }
  const keyAlgParts = parseChildren(spkiParts[0])
  if (keyAlgParts.length < 2 || keyAlgParts[1].tag !== 0x06) {
    throw new Error('Missing EC curve OID in SubjectPublicKeyInfo')
  }
  const curveOid = decodeOid(keyAlgParts[1].value)
  const namedCurve = CURVE_OID_TO_NAME[curveOid]
  if (!namedCurve) throw new Error(`Unsupported EC curve OID: ${curveOid}`)

  return {
    tbsBytes: tbs.bytes,
    sigHash,
    sigDer,
    notBefore,
    notAfter,
    spkiBytes: spki.bytes,
    namedCurve,
  }
}

export function derSigToRaw(derSig, coordLen) {
  const seq = parseAsn1(derSig)
  if (seq.tag !== 0x30) throw new Error('ECDSA DER signature is not a SEQUENCE')
  const parts = parseChildren(seq)
  if (parts.length !== 2 || parts[0].tag !== 0x02 || parts[1].tag !== 0x02) {
    throw new Error('Invalid ECDSA DER signature integers')
  }

  const out = new Uint8Array(coordLen * 2)
  for (let i = 0; i < 2; i++) {
    let val = parts[i].value
    while (val.length > 0 && val[0] === 0x00 && val.length > coordLen) {
      val = val.subarray(1)
    }
    if (val.length > coordLen) throw new Error('ECDSA signature integer exceeds curve width')
    out.set(val, i * coordLen + (coordLen - val.length))
  }
  return out
}

async function importEcdsaKey(spkiBytes, namedCurve) {
  return crypto.subtle.importKey(
    'spki',
    spkiBytes,
    { name: 'ECDSA', namedCurve },
    false,
    ['verify']
  )
}

async function verifyCertSignature(childCert, issuerCert) {
  const coordLen = CURVE_TO_COORD_LEN[issuerCert.namedCurve]
  if (!coordLen) throw new Error(`Unsupported issuer curve: ${issuerCert.namedCurve}`)
  const issuerKey = await importEcdsaKey(issuerCert.spkiBytes, issuerCert.namedCurve)
  const rawSig = derSigToRaw(childCert.sigDer, coordLen)
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: { name: childCert.sigHash } },
    issuerKey,
    rawSig,
    childCert.tbsBytes
  )
  if (!ok) throw new JwsVerificationError('X.509 certificate chain signature mismatch', 401)
}

function assertValidWindow(cert, label, nowMs) {
  if (nowMs < cert.notBefore.getTime() || nowMs > cert.notAfter.getTime()) {
    throw new JwsVerificationError(`${label} certificate is expired or not yet valid`, 401)
  }
}

export async function verifyStoreKitJws(jws, options = {}) {
  const {
    bundleId = '',
    productId = 'bleedr.pro.mcp',
    allowXcode = false,
    rootSha256 = APPLE_ROOT_CA_G3_SHA256,
    now = Date.now(),
  } = options

  if (typeof jws !== 'string' || !jws.trim()) {
    throw new JwsVerificationError('Missing StoreKit JWS', 400)
  }

  const segments = jws.trim().split('.')
  if (segments.length !== 3) {
    throw new JwsVerificationError('Malformed JWS format', 400)
  }
  const [headerB64, payloadB64, sigB64] = segments

  let header
  let payload
  try {
    header = JSON.parse(decodeUtf8(base64UrlToBytes(headerB64)))
    payload = JSON.parse(decodeUtf8(base64UrlToBytes(payloadB64)))
  } catch {
    throw new JwsVerificationError('Invalid JWS JSON encoding', 400)
  }

  if (!payload || typeof payload !== 'object') {
    throw new JwsVerificationError('Invalid JWS payload', 400)
  }

  const originalTransactionId = String(payload.originalTransactionId ?? payload.transactionId ?? '').trim()
  const transactionId = String(payload.transactionId ?? originalTransactionId).trim()
  const payloadProductId = String(payload.productId ?? '').trim()
  const payloadBundleId = String(payload.bundleId ?? '').trim()
  const environment = String(payload.environment ?? 'Production').trim()

  if (!originalTransactionId) {
    throw new JwsVerificationError('JWS missing originalTransactionId', 400)
  }
  if (productId && payloadProductId !== productId) {
    throw new JwsVerificationError(`Unexpected productId: ${payloadProductId}`, 403)
  }
  if (bundleId && bundleId !== '*' && payloadBundleId !== bundleId) {
    throw new JwsVerificationError(`Unexpected bundleId: ${payloadBundleId}`, 403)
  }
  if (payload.revocationDate !== undefined && payload.revocationDate !== null) {
    throw new JwsVerificationError('Transaction has been revoked', 403)
  }

  if (environment === 'Xcode') {
    if (!allowXcode) {
      throw new JwsVerificationError('Xcode StoreKit environment is not allowed', 403)
    }
    return {
      originalTransactionId,
      transactionId,
      productId: payloadProductId,
      bundleId: payloadBundleId,
      environment,
    }
  }

  if (environment !== 'Production' && environment !== 'Sandbox') {
    throw new JwsVerificationError(`Unsupported StoreKit environment: ${environment}`, 403)
  }

  if (header?.alg !== 'ES256') {
    throw new JwsVerificationError(`Unsupported JWS algorithm: ${header?.alg}`, 401)
  }
  if (!Array.isArray(header.x5c) || header.x5c.length < 3) {
    throw new JwsVerificationError('JWS missing required x5c certificate chain', 401)
  }

  let leafDer
  let interDer
  let rootDer
  let leafCert
  let interCert
  let rootCert
  try {
    leafDer = base64ToBytes(header.x5c[0])
    interDer = base64ToBytes(header.x5c[1])
    rootDer = base64ToBytes(header.x5c[2])
    leafCert = parseX509(leafDer)
    interCert = parseX509(interDer)
    rootCert = parseX509(rootDer)
  } catch (err) {
    throw new JwsVerificationError(
      `Invalid x5c certificate chain: ${err instanceof Error ? err.message : 'parse error'}`,
      401
    )
  }

  const pinnedHash = String(rootSha256).replace(/:/g, '').toLowerCase()
  const actualRootHash = await sha256Hex(rootDer)
  if (actualRootHash !== pinnedHash) {
    throw new JwsVerificationError('Untrusted root certificate in x5c chain', 401)
  }

  assertValidWindow(rootCert, 'Root', now)
  assertValidWindow(interCert, 'Intermediate', now)
  assertValidWindow(leafCert, 'Leaf', now)

  await verifyCertSignature(interCert, rootCert)
  await verifyCertSignature(leafCert, interCert)

  if (leafCert.namedCurve !== 'P-256') {
    throw new JwsVerificationError('Leaf certificate must use P-256 for ES256', 401)
  }
  const jwsSig = base64UrlToBytes(sigB64)
  if (jwsSig.length !== 64) {
    throw new JwsVerificationError('Invalid ES256 JWS signature length', 401)
  }
  const leafKey = await importEcdsaKey(leafCert.spkiBytes, 'P-256')
  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  const sigOk = await crypto.subtle.verify(
    { name: 'ECDSA', hash: { name: 'SHA-256' } },
    leafKey,
    jwsSig,
    signingInput
  )
  if (!sigOk) {
    throw new JwsVerificationError('Invalid JWS signature', 401)
  }

  return {
    originalTransactionId,
    transactionId,
    productId: payloadProductId,
    bundleId: payloadBundleId,
    environment,
  }
}
